import type { Candidates } from './candidates.ts';
import { byCodeUnit, join, parent, relative } from './paths.ts';
import type { Placing } from './placing.ts';
import { spelled } from './spelling.ts';
import { decode, lineFinder } from './text.ts';
import type { ContextUnit, FactId, ReasonCode, Scope, Slot, TruncationInfo, Segment } from './types.ts';
import { type Found, NOTHING, type Params, type Work } from './work.ts';

interface Reference { path: string; index: number; written: string }

/**
 * Every `@[label](path)`, also in code. Not a regular expression: one looks for the end again from each label that has none.
 */
function labelled(text: string): Reference[] {
  const out: Reference[] = [];
  let close = -1;
  let end = -1;
  for (let at = text.indexOf('@['); at >= 0;) {
    let next = at + 2;
    if (close < next) close = text.indexOf(']', next);
    if (close < 0) break;
    if (text[close + 1] === '(') {
      const from = close + 2;
      if (end < from) end = text.indexOf(')', from);
      if (end < 0) break;
      if (end > from) {
        out.push({ path: text.slice(from, end), index: at, written: text.slice(at, end + 1) });
        next = end + 1;
      }
    }
    at = text.indexOf('@[', next);
  }
  return out;
}

/** A file that loads at the start, before anything is known about its size. */
export interface Root { slot: Slot; file: Found; scope: Scope; code: ReasonCode }

/** What is pasted in place of a reference. */
interface Pasted { file: Found; from: NonNullable<ContextUnit['importedFrom']> }
/** Part of the text that is sent for a root: its own, or a file pasted into it. `written` is its size in the root's own text. */
interface Piece { bytes: Uint8Array; written: number; pasted: Pasted | null }

type Cut = { segments: Segment[]; truncation: TruncationInfo } | null;

interface Entry extends Root {
  pieces: Piece[];
  /** Files that a reference names but that are not pasted. */
  left: { file: Found; code: ReasonCode; params: Params; fact: FactId; from: NonNullable<ContextUnit['importedFrom']> }[];
  /** Bytes that are kept of all pieces together. */
  keep: number;
  whole: number;
  tokens: number;
}

const NEWLINE = 10;
const encoder = new TextEncoder();

/**
 * Places files for a tool that puts them all in one block: imports are pasted in, each result is cut on its own, and
 * whole files are replaced by their path until the rest fits. Returns the tokens in use.
 */
export function placeBlock(
  { env, spec, scenario: { root, launchDir }, config, home, within, display, identity, follow }: Work,
  { read }: Candidates,
  { loaded, reported, placed, unit, drop, cutAfter }: Placing,
  roots: Root[],
  notInCheckout: (path: string) => boolean,
): number {
  const { fs } = env;
  const block = spec.block!;
  const { paste, cutAt, budget } = block;
  const boundary = config.markerRoot ?? launchDir;

  // Links can give one file several names. The nearest folder wins, then the first slot.
  const depth = (path: string): number => path.split('/').length;
  const order = [...spec.slots, ...spec.user];
  const claims = roots
    .map((r) => ({ r, first: r.slot.claimsFirst ? 0 : r.scope === 'user' ? 2 : 1, at: r.slot.folder ? parent(r.file.path)! : r.file.path.slice(0, -r.slot.names[0]!.length) }))
    .sort((a, b) => a.first - b.first || b.at.length - a.at.length || order.indexOf(a.r.slot) - order.indexOf(b.r.slot))
    .map(({ r }) => r);
  const own = new Set<Root>();
  for (const claim of claims) {
    const key = identity(claim.file.path);
    const winner = placed.get(key);
    if (winner === undefined) {
      placed.set(key, claim.file.path);
      own.add(claim);
    } else if (winner !== claim.file.path && !reported.has(claim.file.path)) {
      drop(claim.slot, claim.file, claim.scope, 'already-loaded', { winner: display(winner) }, [spec.sameFileFact ?? claim.slot.fact]);
    }
  }

  const resolve = (folder: string, written: string): string | null => {
    if (written.startsWith('~/')) return home && join(home, written.slice(2));
    return join(folder, written);
  };
  // One file can be pasted in thousands of places, so its text is kept once.
  const known = new Map<string, { file: Found; text: Uint8Array }>();
  const readPasted = (path: string): { file: Found; text: Uint8Array } => {
    let found = known.get(path);
    if (!found) {
      const file = read(paste.slot, path);
      known.set(path, found = { file, text: encoder.encode(file.cleaned.text) });
    }
    return found;
  };
  const missing = (path: string): { file: Found; text: Uint8Array } =>
    ({ file: { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null }, text: new Uint8Array() });

  const expand = (rootFile: Root): Entry => {
    const { file, scope } = rootFile;
    const { text } = file.cleaned;
    const lineOf = lineFinder(decode(file.bytes!), file.cleaned.removed);
    const pieces: Piece[] = [];
    const left: Entry['left'] = [];
    let at = 0;
    const add = (part: string): void => {
      const bytes = encoder.encode(part);
      pieces.push({ bytes, written: bytes.length, pasted: null });
    };
    const folder = parent(file.path)!;
    const seen = new Set<string>();
    for (const { path: name, index, written } of labelled(text)) {
      const asked = resolve(folder, name);
      if (asked === null) continue;
      const kind = fs.stat(asked);
      if (kind === 'dir') continue;
      const path = kind === 'file' ? spelled(fs, asked) : asked;
      const from = { path: display(file.path), line: lineOf(index), hop: 1 };
      const child = kind === 'file' ? readPasted(path) : missing(path);
      const again = seen.has(path);
      seen.add(path);
      const skip = (code: ReasonCode, params: Params, fact: FactId, which: Found = child.file, by = from): void => {
        if (!again) left.push({ file: which, code, params, fact, from: by });
      };
      if (scope !== 'user' && (!within(boundary, path) || (kind === 'file' && !within(follow(boundary), follow(path))))) skip('outside-repo', {}, paste.facts.outside);
      else if (kind === 'file' && within(root, path) && notInCheckout(relative(root, path))) skip('gitignored', {}, paste.facts.missing);
      else if (kind !== 'file') skip('missing', {}, paste.facts.missing);
      else if (!child.file.bytes) skip('unreadable', {}, paste.facts.load);
      else {
        add(text.slice(at, index));
        pieces.push({ bytes: child.text, written: encoder.encode(written).length, pasted: { file: child.file, from } });
        at = index + written.length;
        if (again) continue;
        // Only one level is pasted.
        const childFolder = parent(path)!;
        const childLine = lineFinder(decode(child.file.bytes), child.file.cleaned.removed);
        const deepest = new Set<string>();
        for (const inner of labelled(child.file.cleaned.text)) {
          const deeper = resolve(childFolder, inner.path);
          if (deeper === null || deepest.has(deeper) || fs.stat(deeper) !== 'file') continue;
          deepest.add(deeper);
          skip('too-deep', { max: 1 }, paste.facts.tooDeep, readPasted(spelled(fs, deeper)).file, { path: display(path), line: childLine(inner.index), hop: 2 });
        }
      }
    }
    add(text.slice(at));
    const whole = pieces.reduce((n, p) => n + p.bytes.length, 0);
    const keep = whole > cutAt.max ? lastLineEnd(pieces, cutAt.max) : whole;
    // A note such as "<truncated 1081 bytes>" takes the place of what is lost.
    const sent = keep < whole ? Math.max(0, keep - 1) + cutAt.note.replace('%', String(whole - Math.max(0, keep - 1))).length : whole;
    return { ...rootFile, pieces, left, keep, whole, tokens: Math.ceil(sent / budget.bytesPerToken) };
  };
  const entries = roots.filter((r) => own.has(r)).map(expand);

  // ---- The shared budget ----

  const byDepth = (a: Entry, b: Entry): number => depth(a.file.path) - depth(b.file.path) || byCodeUnit(a.file.path, b.file.path);
  const total = entries.reduce((n, e) => n + e.tokens, 0);
  let used = 0;
  const out = new Set<Entry>();
  const inTurn = [...entries].sort((a, b) => Number(a.scope === 'user') - Number(b.scope === 'user') || a.tokens - b.tokens || byCodeUnit(b.file.path, a.file.path));
  for (const entry of inTurn) {
    if (used + entry.tokens > budget.max) out.add(entry);
    else used += entry.tokens;
  }

  // ---- The result ----

  const kept = entries.filter((e) => !out.has(e));
  const sorted = [...kept.filter((e) => e.slot.leads), ...kept.filter((e) => !e.slot.leads).sort(byDepth)];
  const shown = new Set(sorted.map((e) => identity(e.file.path)));
  for (const entry of sorted) {
    const { own: ownKeep, pasted } = shares(entry);
    const facts = [entry.slot.fact];
    const push = (file: Found, scope: Scope, code: ReasonCode, keep: number | null, by: FactId[], from?: Pasted['from']): void => {
      const cut: Cut = keep === null ? null : cutAfter(file, keep, { limitId: 'per-file', unit: 'bytes', max: cutAt.max });
      const extra = from ? { importedFrom: from } : {};
      placed.set(identity(file.path), file.path);
      loaded.push(cut
        ? unit(entry.slot, file, scope, 'TRUNCATED', 'start', { code: 'cut', kind: 'loss', params: { max: cutAt.max, usedBefore: 0 }, facts: [cutAt.fact] }, { ...cut, ...extra })
        : unit(entry.slot, file, scope, 'LOADED', 'start', { code, kind: 'loaded', params: {}, facts: by }, { segments: cutAfter(file, Infinity, { limitId: 'per-file', unit: 'bytes', max: cutAt.max }).segments, ...extra }));
    };
    push(entry.file, entry.scope, entry.code, ownKeep, facts);
    for (const { file, from, keep } of pasted) {
      if (shown.has(identity(file.path))) continue;
      shown.add(identity(file.path));
      push(file, 'import', 'imported', keep, [paste.facts.load], from);
    }
  }
  for (const entry of out) {
    if (shown.has(identity(entry.file.path))) continue;
    drop(entry.slot, entry.file, entry.scope, 'path-only', { max: budget.max, total, tokens: entry.tokens }, [budget.fact]);
  }
  for (const entry of out) {
    for (const { pasted } of entry.pieces) {
      if (!pasted || shown.has(identity(pasted.file.path)) || reported.has(pasted.file.path)) continue;
      drop(entry.slot, pasted.file, 'import', 'path-only', { max: budget.max, total, tokens: entry.tokens }, [budget.fact], pasted.from);
    }
  }
  for (const { slot, left } of entries) {
    for (const { file, code, params, fact, from } of left) {
      if (!placed.has(identity(file.path)) && !reported.has(file.path)) drop(slot, file, 'import', code, params, [fact], from);
    }
  }
  return used;
}

/** Bytes up to the end of the last line that fits. A newline right after the limit still ends one. 0 when no line fits. */
function lastLineEnd(pieces: Piece[], max: number): number {
  let start = 0;
  let end = 0;
  for (const { bytes } of pieces) {
    if (start > max) break;
    const newline = bytes.lastIndexOf(NEWLINE, max - start);
    if (newline >= 0) end = start + newline + 1;
    start += bytes.length;
  }
  return end;
}

/** How many bytes are kept of a root's own text and of each file pasted into it. Null: all of them. */
function shares({ pieces, keep, whole }: Entry): { own: number | null; pasted: (Pasted & { keep: number | null })[] } {
  const pasted: (Pasted & { keep: number | null })[] = [];
  let start = 0;
  let own = 0;
  let lost = false;
  for (const piece of pieces) {
    const { length } = piece.bytes;
    const part = Math.min(length, Math.max(0, keep - start));
    if (piece.pasted) {
      pasted.push({ ...piece.pasted, keep: part < length ? part : null });
      if (start < keep) own += piece.written;
    } else {
      own += part;
      lost ||= part < length;
    }
    start += length;
  }
  return { own: keep < whole && lost ? own : null, pasted };
}
