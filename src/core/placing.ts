import { isOutside, parent, relative } from './paths.ts';
import {
  clean, lineAt, lineCount, loadedSegments, type Range, segmentsOf, splitsCharacter,
} from './text.ts';
import type { ContextUnit, FactId, LoadStatus, Reason, ReasonCode, Scope, Segment, Slot, TruncationInfo } from './types.ts';
import { type Arrival, type Found, type Params, type Picked, sizeOf, type Work } from './work.ts';

const KINDS: Record<ReasonCode, Reason['kind']> = {
  'user-file': 'loaded', 'on-walk': 'loaded', 'on-read': 'loaded', 'glob-match': 'loaded', imported: 'loaded', 'config-listed': 'loaded',
  'needs-launch-dir': 'conditional', 'agent-decides': 'conditional', 'manual-only': 'conditional', 'needs-target': 'conditional', 'needs-approval': 'conditional', 'remote-url': 'conditional',
  overridden: 'by-design', blank: 'by-design', 'not-on-launch-path': 'by-design', untrusted: 'by-design', disabled: 'by-design',
  'other-file-present': 'by-design', 'glob-no-match': 'by-design', excluded: 'by-design', 'already-loaded': 'by-design', 'same-text': 'by-design',
  'main-checkout': 'by-design', 'file-type': 'by-design', gitignored: 'by-design', 'linked-outside': 'by-design',
  cut: 'loss', 'cut-on-read': 'loss', 'blank-shadow': 'loss', 'over-budget': 'loss', oversize: 'loss', unreadable: 'loss',
  'no-trigger': 'loss', 'never-attached': 'loss', 'path-only': 'loss', 'outside-repo': 'loss',
  'sibling-unreadable': 'loss', missing: 'loss', 'too-deep': 'loss',
};

export type Placing = ReturnType<typeof startPlacing>;

/** Collects the files that load, wait or are left out. The two tests rule files out by their path. */
export function startPlacing({ scenario: { root }, spec, within, display, identity, follow }: Work, excluded: (path: string) => boolean) {
  const loaded: ContextUnit[] = [];
  const conditional: ContextUnit[] = [];
  const dropped: ContextUnit[] = [];

  const reported = new Set<string>();

  const unit = (
    slot: Slot, file: Found, scope: Scope, status: LoadStatus, when: ContextUnit['when'], reason: Reason,
    extra: Pick<ContextUnit, 'truncation' | 'importedFrom' | 'caveat'> & { segments?: Segment[] } = {},
  ): ContextUnit => {
    const { segments: given, ...rest } = extra;
    const bytes = file.bytes ?? new Uint8Array();
    const segments = given ?? segmentsOf(bytes, [[bytes.length, reason.code === 'over-budget' || reason.code === 'path-only' ? 'cut' : 'unloaded']]);
    const path = display(file.path);
    reported.add(file.path);
    return {
      id: `${slot.id}:${path}`,
      path,
      outsideRepo: !within(root, file.path),
      scope,
      status,
      when,
      order: null,
      reason,
      file: sizeOf(bytes.length),
      loaded: sizeOf(segments.reduce((n, s) => (s.fate === 'loaded' ? n + s.end - s.start : n), 0)),
      segments,
      ...rest,
    };
  };

  const drop = (
    slot: Slot, file: Found, scope: Scope, code: ReasonCode, params: Params = {}, facts: FactId[] = [slot.fact],
    importedFrom?: ContextUnit['importedFrom'],
  ): void => {
    const reason: Reason = { code, kind: KINDS[code], params, facts };
    dropped.push(unit(slot, file, scope, 'DROPPED', null, reason, importedFrom ? { importedFrom } : {}));
  };

  const dropOthers = (slot: Slot, picked: Picked, scope: Scope): void => {
    for (const { file, code, params, fact } of picked.others) {
      if (reported.has(file.path)) continue;
      if (code === 'oversize') drop(slot, file, scope, code, { max: spec.maxFileBytes!.max }, [spec.maxFileBytes!.fact]);
      else if (fact) drop(slot, file, scope, code, params ?? {}, [fact]);
      else drop(slot, file, scope, code, picked.winner ? { winner: display(picked.winner.path) } : {});
    }
  };

  const placed = new Map<string, string>();
  /** Whether the settings leave a file out, by its own path or by the one its link leads to. */
  const ruledOut = (slot: Slot, file: Found): boolean => excluded(file.path) || (slot.linkedOutside !== undefined && excluded(follow(file.path)));
  /** Folders and paths of the files that count for `sameText`, by their text. */
  const texts = new Map<string, { dir: string; path: string }[]>();

  const place = (slot: Slot, file: Found, how: Arrival, importedFrom?: ContextUnit['importedFrom']): boolean => {
    const key = identity(file.path);
    const earlier = placed.get(key);
    if (earlier !== undefined) {
      // On a disk that ignores case, two spellings of one name are one file, not two that collide.
      if (earlier !== file.path && earlier.toLowerCase() !== file.path.toLowerCase() && !reported.has(file.path)) {
        drop(slot, file, how.scope, 'already-loaded', { winner: display(earlier) }, [spec.sameFileFact ?? slot.fact], importedFrom);
      }
      return false;
    }
    if (ruledOut(slot, file)) {
      drop(slot, file, how.scope, 'excluded', {}, [spec.excludes!.fact], importedFrom);
      return false;
    }
    if (slot.sameText) {
      const text = file.cleaned.text.trim();
      const dir = parent(file.path)!;
      const same = texts.get(text) ?? [];
      const twin = same.find((other) => !isOutside(relative(other.dir, dir)));
      if (twin) {
        drop(slot, file, how.scope, 'same-text', { winner: display(twin.path) }, [slot.sameText.fact], importedFrom);
        return false;
      }
      texts.set(text, [...same, { dir, path: file.path }]);
    }
    placed.set(key, file.path);
    const { bytes, cleaned } = file;
    if (how.status === 'CONDITIONAL') {
      const reason: Reason = { code: how.code, kind: 'conditional', params: how.params, facts: how.facts };
      const caveat = how.when === 'on-read' ? mayBeCut(file) : undefined;
      // Text that would be removed can never load, so it is marked already.
      const segments = loadedSegments(bytes!, cleaned.removedBytes).map((s): Segment => (s.fate === 'loaded' ? { ...s, fate: 'unloaded' } : s));
      conditional.push(unit(slot, file, how.scope, 'CONDITIONAL', null, reason, { segments, ...(importedFrom && { importedFrom }), ...(caveat && { caveat }) }));
      return true;
    }
    const reason: Reason = { code: how.code, kind: 'loaded', params: how.params, facts: how.facts };
    const own = slot.cutAt && cleaned.text.length * 3 > slot.cutAt.max ? cutAlone(file, slot.cutAt.max) : null;
    const cut = how.when === 'on-read' ? cutOnRead(file) : null;
    if (own) {
      const lost: Reason = { code: 'cut', kind: 'loss', params: { max: own.truncation.max, usedBefore: 0 }, facts: [slot.cutAt!.fact] };
      loaded.push(unit(slot, file, how.scope, 'TRUNCATED', how.when, lost, { ...own, ...(importedFrom && { importedFrom }) }));
    } else if (cut) {
      const lost: Reason = { code: 'cut-on-read', kind: 'loss', params: { max: cut.truncation.max }, facts: [spec.onReadLimit!.fact] };
      loaded.push(unit(slot, file, how.scope, 'TRUNCATED', how.when, lost, { ...cut, ...(importedFrom && { importedFrom }) }));
    } else {
      const caveat = how.when === 'on-read' ? mayBeCut(file) : undefined;
      const trims = how.when === 'start' && slot.clean?.trim === 'at-start';
      const { removedBytes } = trims ? clean(bytes!, { ...slot.clean, trim: 'always' }) : cleaned;
      const segments = loadedSegments(bytes!, removedBytes);
      loaded.push(unit(slot, file, how.scope, 'LOADED', how.when, reason, { segments, ...(importedFrom && { importedFrom }), ...(caveat && { caveat }) }));
    }
    return true;
  };

  function mayBeCut(file: Found): ContextUnit['caveat'] {
    const limit = spec.onReadLimit;
    const { length } = file.cleaned.text;
    return limit && length > limit.min
      ? { code: 'may-be-cut', params: { chars: length, min: limit.min, max: limit.max }, facts: [limit.fact] }
      : undefined;
  }

  /** Whole lines that fit the largest limit any model has. */
  function cutOnRead(file: Found): { segments: Segment[]; truncation: TruncationInfo } | null {
    const limit = spec.onReadLimit;
    const { text } = file.cleaned;
    if (!limit || text.length <= limit.max) return null;
    const newline = text.lastIndexOf('\n', limit.max - 1);
    const keep = new TextEncoder().encode(text.slice(0, newline < 0 ? limit.max : newline + 1)).length;
    return cutAfter(file, keep, { limitId: 'on-read', unit: 'chars', max: limit.max });
  }

  /** Whole characters that fit a limit that this file shares with no other. */
  function cutAlone(file: Found, max: number): { segments: Segment[]; truncation: TruncationInfo } | null {
    const text = new TextEncoder().encode(file.cleaned.text);
    if (text.length <= max) return null;
    let keep = max;
    while (splitsCharacter(text, keep)) keep--;
    return cutAfter(file, keep, { limitId: 'per-file', unit: 'bytes', max });
  }

  /** Cuts a file after this many bytes of the text that is left once the removed parts are gone. */
  function cutAfter(
    file: Found, keep: number, limit: Pick<TruncationInfo, 'limitId' | 'unit' | 'max'>,
  ): { segments: Segment[]; truncation: TruncationInfo } {
    const { removedBytes } = file.cleaned;
    let left = keep;
    let cut = 0;
    for (const [start, end] of [...removedBytes, [file.bytes!.length, file.bytes!.length] as Range]) {
      const take = Math.min(left, start - cut);
      cut += take;
      left -= take;
      if (left === 0) break;
      cut = end;
    }
    const segments = loadedSegments(file.bytes!, removedBytes, cut);
    const size = (fate: Segment['fate']) => segments.reduce((n, s) => (s.fate === fate ? n + s.end - s.start : n), 0);
    return {
      segments,
      truncation: {
        ...limit, usedBefore: 0, keptBytes: size('loaded'), lostBytes: size('cut'),
        cutLine: lineAt(file.bytes!, cut), totalLines: lineCount(file.bytes!), splitsCharacter: false,
      },
    };
  }

  return { loaded, conditional, dropped, reported, placed, ruledOut, unit, drop, dropOthers, place, cutAfter };
}
