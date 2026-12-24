import { spelled } from './spelling.ts';
import ignore from 'ignore';
import picomatch from 'picomatch';
import { envFlag, loadConfig } from './config.ts';
import { type Shared, SKIP_DIRS } from './file-index.ts';
import { patternEntries, patternsFrom, readFrontmatter } from './frontmatter.ts';
import { findImports } from './markdown.ts';
import { ancestors, basename, byCodeUnit, isOutside, join, parent, relative } from './paths.ts';
import {
  type Cleaned, clean, decode, isBlank, lineAt, lineCount, loadedSegments, type Range, segmentsOf, splitsCharacter,
} from './text.ts';
import { findCheckout } from './trust.ts';
import type {
  CompiledContext, ContextUnit, Environment, FactId, Limit, LoadStatus, Reason, ReasonCode, Scenario, Scope, Segment, Size, Slot, ToolSpec,
  Trace, TruncationInfo,
} from './types.ts';

const KINDS: Record<ReasonCode, Reason['kind']> = {
  'user-file': 'loaded', 'on-walk': 'loaded', 'on-read': 'loaded', 'glob-match': 'loaded', imported: 'loaded', 'config-listed': 'loaded',
  'needs-launch-dir': 'conditional', 'agent-decides': 'conditional', 'manual-only': 'conditional', 'needs-target': 'conditional', 'needs-approval': 'conditional', 'remote-url': 'conditional',
  overridden: 'by-design', blank: 'by-design', 'not-on-launch-path': 'by-design', untrusted: 'by-design', disabled: 'by-design',
  'other-file-present': 'by-design', 'glob-no-match': 'by-design', excluded: 'by-design', gitignored: 'by-design', 'already-loaded': 'by-design',
  'main-checkout': 'by-design', 'file-type': 'by-design',
  cut: 'loss', 'cut-on-read': 'loss', 'blank-shadow': 'loss', 'over-budget': 'loss', oversize: 'loss', unreadable: 'loss',
  'sibling-unreadable': 'loss', missing: 'loss', 'too-deep': 'loss',
};

type Params = Reason['params'];

interface Found {
  path: string;
  /** Null when the file is missing or cannot be read. */
  bytes: Uint8Array | null;
  cleaned: Cleaned;
  blank: boolean;
  oversize: boolean;
  /** Null when the file does not depend on what is being read. */
  patterns: string[] | null;
  /** Set when the slot has a gate and the file is not switched on: nothing adds it unless a pattern matches. */
  hold?: 'agent-decides' | 'manual-only';
}
interface Picked {
  winner: Found | null;
  others: { file: Found; code: ReasonCode; params?: Params; fact?: FactId }[];
  /** Paths with nothing there that would have come before the winner. */
  absent: string[];
}

/** How and why a file reaches the model in this scenario. */
interface Arrival {
  scope: Scope;
  status: 'LOADED' | 'CONDITIONAL';
  when: 'start' | 'on-read';
  code: ReasonCode;
  params: Params;
  facts: FactId[];
  /** Folder that patterns of the file, and of what it imports, start from. */
  base?: string;
}

const NOTHING: Cleaned = { text: '', removed: [], removedBytes: [], blank: true };
const sizeOf = (bytes: number): Size => ({ bytes, estTokens: Math.ceil(bytes / 4) });
const sum = (sizes: Size[]): Size =>
  sizes.reduce((a, b) => ({ bytes: a.bytes + b.bytes, estTokens: a.estTokens + b.estTokens }), { bytes: 0, estTokens: 0 });

export const emptyTrace = (): Trace => ({ imports: [], config: [], spent: [], absent: [], listed: [] });

/** `shared` changes how long it takes, not the result. */
export function compile(env: Environment, spec: ToolSpec, scenario: Scenario, trace?: Trace, shared?: Shared): CompiledContext {
  const { fs } = env;
  const { root, launchDir, target } = scenario;
  const all = scenario.scope === 'all';
  const home = all ? env.home : null;
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  const within = (dir: string | null, path: string): boolean => dir !== null && !isOutside(relative(dir, path));
  const display = (path: string): string => {
    if (configDir && within(configDir, path)) return `${configLabel}/${relative(configDir, path)}`;
    if (!within(root, path) && home && within(home, path)) return `~/${relative(home, path)}`;
    return relative(root, path);
  };
  const checkout = findCheckout(env, launchDir);
  const config = loadConfig(env, spec, scenario, configDir, checkout, display, trace);
  const { notes } = config; // shared: reading a setting later can add a note
  if (all && !configDir) notes.push(`No home directory is known, so user files for ${spec.name} were not checked.`);
  const { env: variable, default: usual, desktopApp } = spec.configDir;
  const usualDir = home && join(home, usual.replace(/^~\//, ''));
  const unusedDir = spec.configDir.unusedDefault && configDir !== usualDir ? usualDir : null;
  if (desktopApp && variable && configDir && env.env[variable] && configDir !== usualDir) {
    notes.push(`$${variable} is set here, so honor looked for user files there. If only your terminal sets it, ${desktopApp} may use ${usual} instead.`);
  }

  const loaded: ContextUnit[] = [];
  const conditional: ContextUnit[] = [];
  const dropped: ContextUnit[] = [];

  // ---- Reading ----

  const cache = new Map<string, Found>();
  const read = (slot: Slot, path: string): Found => {
    const known = cache.get(`${slot.id}\n${path}`);
    if (known) return known;
    let bytes: Uint8Array | null = null;
    try {
      bytes = fs.readFile(path);
    } catch { /* reported as unreadable */ }
    const cleaned = bytes ? clean(bytes, slot.clean ?? {}) : NOTHING;
    const file: Found = {
      path,
      bytes,
      cleaned,
      blank: bytes !== null && cleaned.blank,
      oversize: bytes !== null && spec.maxFileBytes !== undefined && bytes.length > spec.maxFileBytes.max,
      patterns: null,
    };
    if (bytes && slot.patterns) {
      const { key, gate } = slot.patterns;
      const { fields } = readFrontmatter(decode(bytes).replace(/^\ufeff/, ''));
      const value = Object.hasOwn(fields, key) ? fields[key] : undefined;
      if (!gate) {
        file.patterns = patternsFrom(value);
      } else if (fields[gate.key] !== true) {
        // A pattern that covers everything still waits for a file to be read.
        file.patterns = patternsFrom(value) ?? (patternEntries(value).length > 0 ? ['**'] : null);
        const described = typeof fields[gate.descriptionKey] === 'string' && (fields[gate.descriptionKey] as string).trim() !== '';
        if (!file.patterns) file.hold = described ? 'agent-decides' : 'manual-only';
      }
    }
    cache.set(`${slot.id}\n${path}`, file);
    return file;
  };

  const realPath = (path: string): string => {
    try {
      return fs.realpath(path);
    } catch {
      return path;
    }
  };
  const identity = (path: string): string => (spec.sameFile === 'real-path' ? spelled(fs, realPath(path)) : path);

  // ---- Reporting ----

  const reported = new Set<string>();

  const unit = (
    slot: Slot, file: Found, scope: Scope, status: LoadStatus, when: ContextUnit['when'], reason: Reason,
    extra: Pick<ContextUnit, 'truncation' | 'importedFrom' | 'caveat'> & { segments?: Segment[] } = {},
  ): ContextUnit => {
    const { segments: given, ...rest } = extra;
    const bytes = file.bytes ?? new Uint8Array();
    const segments = given ?? segmentsOf(bytes, [[bytes.length, reason.code === 'over-budget' ? 'cut' : 'unloaded']]);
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

  // ---- Choosing between candidates ----

  const pick = (slot: Slot, names: string[], dir: string): Picked => {
    const picked: Picked = { winner: null, others: [], absent: [] };
    const seen = new Map<string, string>();
    const disabledFlag = envFlag(env.env, slot.disableNamesByEnv?.vars);
    const disabledNames = disabledFlag ? new Set(slot.disableNamesByEnv!.names) : null;
    for (const name of names) {
      const path = name.startsWith('~/') ? (home ? join(home, name.slice(2)) : null) : join(dir, name);
      if (path === null || within(unusedDir, path)) continue;
      const kind = fs.stat(path);
      if (kind === null && !picked.winner && !disabledNames?.has(name)) picked.absent.push(path);
      if (kind !== 'file') continue;
      // On a disk that ignores case, two spellings find the same file.
      const same = seen.get(path.toLowerCase());
      if (same !== undefined && same === realPath(path)) continue;
      seen.set(path.toLowerCase(), realPath(path));

      const file = read(slot, path);
      if (disabledNames?.has(name)) {
        picked.others.push({ file, code: 'disabled', params: { env: disabledFlag! }, fact: slot.disableNamesByEnv!.fact });
      } else if (file.oversize && !picked.winner) {
        picked.others.push({ file, code: 'oversize' });
      } else if (picked.winner) {
        const code = !picked.winner.blank ? 'overridden' : file.blank ? 'blank' : 'blank-shadow';
        picked.others.push({ file, code });
      } else if ((slot.accept !== 'exists' && !file.bytes) || (slot.accept === 'non-blank' && file.blank)) {
        picked.others.push({ file, code: file.bytes ? 'blank' : 'unreadable' });
      } else {
        picked.winner = file;
      }
    }
    return picked;
  };

  /** Every file with the slot's ending below its folder, in path order. */
  const filesIn = (folder: string, ending: string, { flat = false, caseless = false } = {}): { files: string[]; absent: string[] } => {
    const files: string[] = [];
    const absent: string[] = [];
    const visited = new Set<string>();
    const visit = (dir: string): void => {
      const real = realPath(dir);
      if (visited.has(real)) return;
      visited.add(real);
      for (const { name } of list(dir).sort((a, b) => byCodeUnit(a.name, b.name))) {
        const path = join(dir, name);
        const kind = fs.stat(path);
        const endsRight = (caseless ? name.toLowerCase().endsWith(ending.toLowerCase()) : name.endsWith(ending));
        if (kind === 'dir') {
          if (!flat) visit(path);
        } else if (kind === 'file' && endsRight) files.push(path);
        // A link to nothing. Without an ending it was probably meant to be a folder.
        else if (kind === null && (endsRight || (!flat && !name.includes('.')))) absent.push(path);
      }
    };
    const kind = fs.stat(folder);
    if (kind === 'dir') visit(folder);
    else if (kind === null) absent.push(folder);
    return { files, absent };
  };

  const list = (dir: string, unlisted?: string[]): ReturnType<typeof fs.readdir> => {
    try {
      return fs.readdir(dir);
    } catch {
      unlisted?.push(dir);
      notes.push(`${display(dir) || '.'} could not be listed, so files below it were not checked.`);
      return [];
    }
  };

  const namesOf = new Map(
    [...spec.user, ...spec.slots].map((slot) => [slot, slotNames(env, slot, config.get, notes)] as const),
  );
  /** One result per independent choice: a folder slot takes every file. */
  const choose = (slot: Slot, dir: string): Picked[] => {
    if (!slot.folder) return [pick(slot, namesOf.get(slot)!, dir)];
    const { path, ending } = slot.folder;
    const base = path.startsWith('~/') ? home : dir;
    if (base === null) return [];
    const folder = join(base, path.replace(/^~\//, ''));
    if (within(unusedDir, folder)) return [];
    const { files, absent } = filesIn(folder, ending, slot.folder);
    if (slot.folder.diskOrder && files.length > 1) {
      notes.push(`Files in ${display(folder)} load in the order the disk lists them, which honor cannot see. They are shown sorted by name, and the real order may differ.`);
    }
    return [...files.map((file) => pick(slot, [relative(folder, file)], folder)), { winner: null, others: [], absent }];
  };

  // ---- What the settings turn off ----

  const mode = spec.mode && config.get(spec.mode.setting);
  const modeOf = (slot: Slot): 'on' | 'off' | 'fallback' => (mode !== undefined ? (slot.modes?.[mode] ?? 'on') : 'on');
  const budgets = new Map<Limit, { max: number; used: number }>();
  for (const limit of spec.limits) budgets.set(limit, { max: config.get(limit.max), used: 0 });
  const limitOf = (slot: Slot): Limit | undefined => spec.limits.find((l) => l.slots.includes(slot.id));
  const offReason = (slot: Slot): { code: ReasonCode; params?: Params; fact: FactId } | null => {
    const flag = envFlag(env.env, slot.disabledByEnv?.vars);
    if (flag) return { code: 'disabled', params: { env: flag }, fact: slot.disabledByEnv!.fact };
    if (config.untrusted) return { code: 'untrusted', fact: spec.trust!.fact };
    if (modeOf(slot) === 'off') return { code: 'disabled', fact: spec.mode!.fact };
    const limit = limitOf(slot);
    return limit?.zeroDisables && budgets.get(limit)!.max === 0 ? { code: 'disabled', fact: limit.fact } : null;
  };

  const excluded = excludeTest();
  function excludeTest(): (path: string) => boolean {
    if (!spec.excludes) return () => false;
    const patterns = config.get(spec.excludes.setting).filter(Boolean).map((p) => p.replaceAll('\\', '/'));
    if (patterns.length === 0) return () => false;
    return picomatch(patterns, { dot: true, windows: false });
  }

  const gitignored = gitignoreTest();
  /** Only what the repo's root .gitignore and the global one in the home folder say; nested .gitignore files do not count. */
  function gitignoreTest(): (path: string) => boolean {
    const root = config.markerRoot;
    if (!spec.gitignore || root === null) return () => false;
    const rules = ignore();
    for (const file of [join(root, '.gitignore'), ...(home ? [join(home, '.gitignore')] : [])]) {
      try {
        rules.add(decode(fs.readFile(file)).replace(/^\ufeff/, ''));
      } catch { /* no such file */ }
    }
    return (path) => {
      const inside = relative(root, path);
      return !isOutside(inside) && inside !== '' && rules.ignores(inside);
    };
  }

  // ---- Placing files in the context ----

  const placed = new Map<string, string>();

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
    if (excluded(file.path)) {
      drop(slot, file, how.scope, 'excluded', {}, [spec.excludes!.fact], importedFrom);
      return false;
    }
    if (gitignored(file.path)) {
      drop(slot, file, how.scope, 'gitignored', {}, [spec.gitignore!.fact], importedFrom);
      return false;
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
    const cut = how.when === 'on-read' ? cutOnRead(file) : null;
    if (cut) {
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
    const { text, removedBytes } = file.cleaned;
    if (!limit || text.length <= limit.max) return null;
    const newline = text.lastIndexOf('\n', limit.max - 1);
    let left = new TextEncoder().encode(text.slice(0, newline < 0 ? limit.max : newline + 1)).length;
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
        limitId: 'on-read', unit: 'chars', max: limit.max, usedBefore: 0, keptBytes: size('loaded'), lostBytes: size('cut'),
        cutLine: lineAt(file.bytes!, cut), totalLines: lineCount(file.bytes!), splitsCharacter: false,
      },
    };
  }

  // ---- Imports ----

  /** Imports that wait for approval. They count only if nothing else loads the file. */
  const waiting: (() => void)[] = [];

  const placeWithImports = (slot: Slot, file: Found, how: Arrival): void => {
    if (place(slot, file, how)) placeImports(slot, file, how, 1);
  };

  const placeImports = (slot: Slot, file: Found, how: Arrival, hop: number): void => {
    const rules = spec.imports;
    if (!rules || !slot.imports || !file.bytes) return;
    const { text, removed } = file.cleaned;
    const done = new Set<string>();
    let lines: number[] | null = null;
    for (const ref of findImports(text)) {
      const path = resolveImport(file.path, ref.path);
      if (path === null || done.has(path)) continue;
      done.add(path);
      const importedFrom = { path: display(file.path), line: lineOf((lines ??= lineBreaks(file)), ref.offset, removed), hop };
      const kind = fs.stat(path);
      if (kind === 'file') trace?.imports.push({ from: importedFrom.path, to: display(path), line: importedFrom.line });
      const child: Found = kind === 'file' ? read(slot, path) : { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null };
      const skip = (code: ReasonCode, params: Params, fact: FactId): void => {
        if (!placed.has(identity(path)) && !reported.has(path)) drop(slot, child, 'import', code, params, [fact], importedFrom);
      };
      const ending = /[^/]\.([^./]*)$/.exec(path)?.[1]!.toLowerCase();
      const readable = ending === undefined || rules.endings.includes(ending);
      if (kind !== 'file') {
        // Most `@words` in prose are not file names, so only plausible paths are reported.
        const plausible = ending !== undefined ? readable : /^(\.\.?\/|~\/|\/)/.test(ref.path);
        if (kind === null && plausible) skip('missing', {}, rules.facts.missing);
      } else if (hop > rules.maxHops) {
        skip('too-deep', { max: rules.maxHops }, rules.facts.tooDeep);
      } else if (!readable) {
        skip('file-type', { ending }, rules.facts.fileType);
      } else if (!child.bytes) {
        skip('unreadable', {}, rules.facts.load);
      } else if (child.oversize) {
        skip('oversize', { max: spec.maxFileBytes!.max }, spec.maxFileBytes!.fact);
      } else if (!child.blank) {
        const outside = how.scope !== 'user' && !fromUser.has(file.path) && !within(launchDir, path);
        const next: Arrival = { ...how, scope: 'import', code: 'imported', params: {}, facts: [rules.facts.load] };
        if (fromUser.has(file.path) || how.scope === 'user') fromUser.add(path);
        const arrive = (arrival: Arrival): void => {
          if (slot.patterns && child.patterns && arrival.base) {
            byPattern.push({ slot, file: child, scope: 'import', base: arrival.base, importedFrom });
            return;
          }
          if (place(slot, child, arrival, importedFrom)) placeImports(slot, child, arrival, hop + 1);
        };
        if (!outside || how.code === 'needs-approval') arrive(outside ? { ...next, code: 'needs-approval', facts: how.facts } : next);
        else waiting.push(() => arrive({ ...next, status: 'CONDITIONAL', code: 'needs-approval', facts: [rules.facts.approval] }));
      }
    }
  };
  const fromUser = new Set<string>();

  function resolveImport(from: string, path: string): string | null {
    if (path.includes('\\')) return null;
    if (path.startsWith('~/')) return env.home && all ? join(env.home, path.slice(2)) : null;
    return join(parent(from)!, path);
  }

  /** Where the line breaks of the file on disk are, read once for all the imports in it. */
  function lineBreaks(file: Found): number[] {
    const text = decode(file.bytes!);
    const breaks: number[] = [];
    for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) breaks.push(i);
    return breaks;
  }

  /** Line in the file on disk, given an offset in the cleaned text. */
  function lineOf(breaks: number[], offset: number, removed: Range[]): number {
    let at = offset;
    for (const [start, end] of removed) if (start <= at) at += end - start;
    let low = 0;
    let high = breaks.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (breaks[middle]! < at) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  }

  // ---- Files present at the start ----

  /** Files that wait for a matching file to be read, with the folder their patterns start from. */
  type Waiting = { slot: Slot; file: Found; scope: Scope; base: string; importedFrom?: ContextUnit['importedFrom'] };
  const byPattern: Waiting[] = [];

  /** A file that no rule adds by itself: the model may pick it, or only a person can. */
  const held = (slot: Slot, file: Found, scope: Scope): void => {
    place(slot, file, { scope, status: 'CONDITIONAL', when: 'start', code: file.hold!, params: {}, facts: [slot.patterns!.gate!.fact] });
  };

  const start = (slot: Slot, file: Found, scope: Scope, code: ReasonCode, dir: string): void => {
    const base = slot.patterns?.base === 'launch-dir' ? launchDir : dir;
    const arrival: Arrival = { scope, status: 'LOADED', when: 'start', code, params: {}, facts: [slot.fact], base };
    if (file.patterns) {
      byPattern.push({ slot, file, scope, base: arrival.base! });
      placeImports(slot, file, arrival, 1);
    } else if (file.hold && !file.blank) {
      held(slot, file, scope);
    } else if (file.blank && !slot.loadsBlank) {
      drop(slot, file, scope, 'blank');
    } else {
      placeWithImports(slot, file, arrival);
    }
  };

  /** The walk can pass these too, but they do not count as project files there. */
  const userFiles = new Set<string>();
  if (configDir) {
    for (const slot of spec.user) {
      for (const picked of choose(slot, configDir)) {
        if (modeOf(slot) === 'off') {
          dropAll(slot, picked, 'user', 'disabled', {}, spec.mode!.fact);
          continue;
        }
        if (picked.winner) {
          userFiles.add(picked.winner.path);
          start(slot, picked.winner, 'user', 'user-file', configDir);
        }
        dropOthers(slot, picked, 'user');
      }
    }
  }

  const userPatterns = byPattern.length;
  const up = ancestors(launchDir);
  const chain = ((): string[] => {
    const { stop } = spec.walk;
    if (stop.at === 'filesystem-root') return stop.inclusive ? up : up.slice(0, -1);
    if (stop.homeIfInside && home && within(home, launchDir)) return up.slice(0, up.indexOf(home) + 1);
    return config.markerRoot === null ? [launchDir] : up.slice(0, up.indexOf(config.markerRoot) + 1);
  })();
  const visibleChain = chain.filter((dir) => all || within(root, dir));
  const walk = spec.walk.order === 'nearest-first' ? visibleChain : visibleChain.reverse();
  const slots = spec.slots.filter((slot) => all || slot.scope !== 'local');
  const scopeOf = (slot: Slot): Scope => slot.scope ?? 'project';

  /** Main checkout of the worktree the agent is in, when the worktree is inside it. */
  const main = checkout?.trustRoot && checkout.trustRoot !== checkout.root && within(checkout.trustRoot, checkout.root) ? checkout.trustRoot : null;
  const inMainCheckout = (slot: Slot, dir: string, file: Found): boolean => {
    if (!main || !slot.mainCheckout || !within(main, dir) || within(checkout!.root, dir)) return false;
    if (slot.mainCheckout.skip === 'all') return true;
    const own = pick(slot, namesOf.get(slot)!, checkout!.root).winner;
    return dir === main && own !== null && basename(own.path) === basename(file.path);
  };

  const hasContent = (slot: Slot, dir: string): Found | null => {
    if (offReason(slot)) return null;
    const usable = (file: Found | null): file is Found =>
      file !== null && file.bytes !== null && !file.blank && !userFiles.has(file.path) && !excluded(file.path) && !inMainCheckout(slot, dir, file);
    return choose(slot, dir).map((p) => p.winner).find(usable) ?? null;
  };
  /** The file that keeps a fallback slot from loading in any of these directories. */
  const blocker = (slot: Slot, dirs: string[]): Found | null => {
    if (modeOf(slot) !== 'fallback' || !slot.fallbackFor) return null;
    for (const dir of dirs) {
      for (const other of slots.filter((s) => slot.fallbackFor!.slots.includes(s.id))) {
        const found = hasContent(other, dir);
        if (found) return found;
      }
    }
    return null;
  };

  function dropAll(slot: Slot, picked: Picked, scope: Scope, code: ReasonCode, params: Params, fact: FactId): void {
    const files = [...(picked.winner ? [picked.winner] : []), ...picked.others.map((o) => o.file)];
    for (const file of files) if (!reported.has(file.path)) drop(slot, file, scope, code, params, [fact]);
  }

  /** Calls `use` for each file that is not ruled out by a setting or by another file. */
  const consider = (slot: Slot, dir: string, scope: Scope, others: string[], use: (file: Found) => void): void => {
    const off = offReason(slot);
    const other = off ? null : blocker(slot, others);
    for (const picked of choose(slot, dir)) {
      if (off) dropAll(slot, picked, scope, off.code, off.params ?? {}, off.fact);
      else if (other) dropAll(slot, picked, scope, 'other-file-present', { winner: display(other.path) }, slot.fallbackFor!.fact);
      else {
        if (picked.winner && inMainCheckout(slot, dir, picked.winner)) drop(slot, picked.winner, scope, 'main-checkout', {}, [slot.mainCheckout!.fact]);
        else if (picked.winner) use(picked.winner);
        dropOthers(slot, picked, scope);
        trace?.absent.push(...picked.absent.filter((path) => !excluded(path)));
      }
    }
  };

  const sharing = new Map<Limit, { slot: Slot; file: Found }[]>();
  const keepsNearest = spec.walk.keepsDuplicate === 'nearest';
  const userCount = loaded.length;
  for (const dir of keepsNearest ? walk.toReversed() : walk) {
    for (const slot of slots) {
      const limit = limitOf(slot);
      consider(slot, dir, scopeOf(slot), walk, (file) => {
        if (limit) sharing.set(limit, [...(sharing.get(limit) ?? []), { slot, file }]);
        else if (!file.bytes) drop(slot, file, scopeOf(slot), 'unreadable');
        else start(slot, file, scopeOf(slot), 'on-walk', dir);
      });
    }
  }
  if (keepsNearest) loaded.push(...loaded.splice(userCount).reverse());
  for (const [limit, files] of sharing) spend(limit, files);

  // ---- Files listed in config ----

  if (spec.listedFiles) {
    const listed = spec.listedFiles;
    const listedSlot: Slot = { id: 'config-listed', names: [], accept: 'readable', loadsBlank: true, ...(listed.clean && { clean: listed.clean }), fact: listed.facts.load };
    const projectEnabled = !envFlag(env.env, listed.projectDisabledByEnv);
    const projectRoot = config.markerRoot ?? launchDir;
    const globUpDirs = up.slice(0, up.indexOf(projectRoot) + 1).filter((dir) => all || within(root, dir));

    const matchGlob = (baseDir: string, pattern: string): string[] => {
      if (!picomatch.scan(pattern).isGlob) {
        const full = join(baseDir, pattern);
        return fs.stat(full) === 'file' ? [full] : [];
      }
      const parts = pattern.split('/');
      let split = 0;
      while (split < parts.length && !picomatch.scan(parts[split]!).isGlob) split++;
      const staticPrefix = parts.slice(0, split).join('/');
      const globPart = parts.slice(split).join('/');
      const searchRoot = staticPrefix ? join(baseDir, staticPrefix) : baseDir;
      if (fs.stat(searchRoot) !== 'dir') return [];
      if (/!\(/.test(globPart)) notes.push(`The pattern ${JSON.stringify(globPart)} uses !( ), which honor does not match exactly as the tool does.`);
      const key = `${searchRoot}\n${globPart}`;
      const known = shared?.globs.get(key);
      if (known) {
        known.unlisted.forEach((dir) => list(dir)); // adds the notes
        return [...known.files];
      }
      // picomatch reads [!0-9] as the characters ! 0-9; the tools read it as "not 0-9".
      const matcher = picomatch(globPart.replace(/\[!/g, '[^'), { dot: true, windows: false });
      const out: string[] = [];
      const unlisted: string[] = [];
      // Dependencies and .git are searched too, because the tools do.
      const visit = (dir: string): void => {
        for (const entry of list(dir, unlisted).sort((a, b) => byCodeUnit(a.name, b.name))) {
          const full = join(dir, entry.name);
          if (entry.kind === 'dir') {
            visit(full);
          } else if (entry.kind === 'file' || (entry.kind === 'link' && fs.stat(full) === 'file')) {
            if (matcher(relative(searchRoot, full))) out.push(full);
          }
        }
      };
      visit(searchRoot);
      shared?.globs.set(key, { files: [...out], unlisted });
      return out;
    };

    const matchAbsolute = (pattern: string): string[] => {
      if (!picomatch.scan(pattern).isGlob) return fs.stat(pattern) === 'file' ? [pattern] : [];
      const rootMatch = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.exec(pattern)![0];
      return matchGlob(rootMatch, pattern.slice(rootMatch.length));
    };

    const missing = (path: string, from: Pick<Trace['listed'][number], 'entry' | 'config' | 'fromUser'>): void => {
      if (!all && !within(root, path)) return;
      if (placed.has(identity(path)) || reported.has(path)) return;
      const scope: Scope = !within(root, path) && ((home && within(home, path)) || (configDir && within(configDir, path))) ? 'user' : 'project';
      trace?.listed.push({ ...from, path: display(path), found: false, facts: [listed.facts.missing] });
      drop(listedSlot, { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null }, scope, 'missing', {}, [listed.facts.missing]);
    };

    for (const rawEntry of config.get(listed.setting)) {
      if (/^https?:\/\//i.test(rawEntry) && URL.canParse(rawEntry)) {
        conditional.push({
          id: `${listedSlot.id}:${rawEntry}`,
          path: rawEntry,
          outsideRepo: true,
          scope: 'project',
          status: 'CONDITIONAL',
          when: null,
          order: null,
          reason: { code: 'remote-url', kind: 'conditional', params: {}, facts: [listed.facts.remoteUrl] },
          file: sizeOf(0),
          loaded: sizeOf(0),
          segments: [],
        });
        continue;
      }
      const entry = rawEntry.replaceAll('\\', '/');
      let expanded = entry;
      if (entry.startsWith('~/')) {
        if (!home) continue;
        expanded = join(home, entry.slice(2));
      }
      const isAbs = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.test(expanded);
      const isGlob = picomatch.scan(expanded).isGlob;
      const { label, fromUser: byUser } = config.sourceOf(listed.setting, rawEntry);
      const from = { entry: rawEntry, config: label, fromUser: byUser };
      let matches: string[] = [];
      if (isAbs) {
        if (!all && !isGlob && !within(root, expanded)) continue;
        matches = matchAbsolute(expanded).filter((p) => all || within(root, p));
        if (matches.length === 0 && !isGlob) missing(expanded, from);
      } else if (projectEnabled) {
        const seen = new Set<string>();
        for (const dir of globUpDirs) {
          for (const found of matchGlob(dir, expanded)) {
            if (all || within(root, found)) seen.add(found);
          }
        }
        matches = [...seen];
        if (matches.length === 0 && !isGlob) missing(join(launchDir, expanded), from);
      } else if (listed.fallbackToConfigDir && configDir) {
        matches = matchGlob(configDir, expanded);
        if (matches.length === 0 && !isGlob) missing(join(configDir, expanded), from);
      }
      // In repo scope, matches outside the repo were left out, so nothing can be said about patterns that lead there.
      const leavesRepo = !all && (isAbs ? !within(root, join(expanded.replace(/[^/]*[*?[{(!+@].*$/, ''), '.')) : expanded.split('/').includes('..'));
      if (isGlob && !leavesRepo) trace?.listed.push({ ...from, path: null, found: matches.length > 0, facts: [listed.facts.glob] });
      for (const rawPath of matches.sort(byCodeUnit)) {
        const path = listed.resolveRealPath ? realPath(rawPath) : rawPath;
        if (!all && !within(root, path)) continue;
        const file = read(listedSlot, path);
        const scope: Scope = !within(root, path) && ((home && within(home, path)) || (configDir && within(configDir, path))) ? 'user' : 'project';
        if (file.oversize && spec.maxFileBytes) {
          if (!placed.has(identity(path)) && !reported.has(path)) {
            drop(listedSlot, file, scope, 'oversize', { max: spec.maxFileBytes.max }, [spec.maxFileBytes.fact]);
          }
        } else if (!file.bytes) {
          if (!placed.has(identity(path)) && !reported.has(path)) drop(listedSlot, file, scope, 'unreadable');
        } else {
          place(listedSlot, file, {
            scope, status: 'LOADED', when: 'start', code: 'config-listed', params: {},
            facts: [isGlob ? listed.facts.glob : listed.facts.load],
          });
        }
      }
    }
  }

  // ---- A size budget shared by several files ----

  function spend(limit: Limit, files: { slot: Slot; file: Found }[]): void {
    const budget = budgets.get(limit)!;
    // Reading stops once the budget is spent, so a later unreadable file does no harm.
    let spent = 0;
    const broken = files.find(({ file }) => {
      if (spent >= budget.max) return false;
      if (!file.bytes) return true;
      const kept = file.bytes.subarray(0, budget.max - spent);
      if (!isBlank(kept)) spent += kept.length;
      return false;
    });
    for (const { slot, file } of files) {
      const scope = scopeOf(slot);
      const left = budget.max - budget.used;
      const usedBefore = budget.used;
      if (file.blank) {
        drop(slot, file, scope, 'blank');
      } else if (broken && slot.readErrorDropsAll) {
        const code = file.bytes ? 'sibling-unreadable' : 'unreadable';
        drop(slot, file, scope, code, file.bytes ? { cause: display(broken.file.path) } : {}, [slot.readErrorDropsAll.fact]);
      } else if (left === 0 || (file.bytes && isBlank(file.bytes.subarray(0, left)))) {
        trace?.spent.push({ limit: limit.id, path: display(file.path), bytes: file.bytes?.length ?? 0, kept: 0 });
        drop(slot, file, scope, 'over-budget', { max: budget.max, usedBefore }, [limit.fact]);
      } else if (!file.bytes) {
        drop(slot, file, scope, 'unreadable');
      } else {
        const { bytes } = file;
        const kept = Math.min(left, bytes.length);
        budget.used += kept;
        trace?.spent.push({ limit: limit.id, path: display(file.path), bytes: bytes.length, kept });
        if (bytes.length <= left) {
          start(slot, file, scope, 'on-walk', parent(file.path)!);
          continue;
        }
        const truncation: TruncationInfo = {
          limitId: limit.id, unit: 'bytes', max: budget.max, usedBefore, keptBytes: left, lostBytes: bytes.length - left,
          cutLine: lineAt(bytes, left), totalLines: lineCount(bytes), splitsCharacter: splitsCharacter(bytes, left),
        };
        const reason: Reason = { code: 'cut', kind: 'loss', params: { max: budget.max, usedBefore }, facts: [limit.fact] };
        placed.set(identity(file.path), file.path);
        loaded.push(unit(slot, file, scope, 'TRUNCATED', 'start', reason, { segments: segmentsOf(bytes, [[left, 'loaded'], [bytes.length, 'cut']]), truncation }));
      }
    }
  }

  // ---- Files below the launch directory, or elsewhere on the way to the target ----

  const below = spec.belowLaunchDir;
  const further = target === undefined
    ? directoriesBelow(launchDir).sort(byCodeUnit)
    : spec.walk.order === 'nearest-first' ? directoriesToward(target) : directoriesToward(target).sort(byCodeUnit);
  const slotOrder = below.mode === 'on-read' && below.slotOrder ? below.slotOrder : slots.map((s) => s.id);
  const later = [...slots].sort((a, b) => slotOrder.indexOf(a.id) - slotOrder.indexOf(b.id));

  for (const waitingFile of byPattern.splice(0, userPatterns)) matchPatterns(waitingFile);

  const explore = (dir: string, chosen: Slot[]): void => {
    const reads = below.mode === 'on-read' && within(launchDir, dir);
    const from = relative(root, dir) || '.';
    const nested: Waiting[] = [];
    const onRead: Arrival = {
      scope: 'nested', status: target === undefined ? 'CONDITIONAL' : 'LOADED', when: 'on-read', code: 'on-read', params: { dir: from }, facts: [below.fact], base: dir,
    };
    for (const slot of chosen) {
      const scope: Scope = 'nested';
      consider(slot, dir, scope, reads ? [...walk, dir] : walk, (file) => {
        if (reported.has(file.path) || placed.has(identity(file.path))) return;
        if (file.patterns && reads) {
          nested.push({ slot, file, scope, base: dir });
          placeImports(slot, file, onRead, 1);
        } else if (file.hold && reads && !file.blank) {
          held(slot, file, scope);
        } else if (file.blank && !slot.loadsBlank) {
          drop(slot, file, scope, 'blank');
        } else if (!file.bytes) {
          drop(slot, file, scope, 'unreadable');
        } else if (reads) {
          placeWithImports(slot, file, onRead);
        } else if (target === undefined) {
          place(slot, file, { scope, status: 'CONDITIONAL', when: 'start', code: 'needs-launch-dir', params: { launchDir: from }, facts: [below.fact] });
        } else {
          drop(slot, file, scope, 'not-on-launch-path', { launchDir: from }, [below.fact]);
        }
      });
    }
    nested.forEach(matchPatterns);
  };
  for (const dir of further) explore(dir, later.filter((slot) => !slot.lastOnRead));
  byPattern.forEach(matchPatterns);
  for (const dir of further) explore(dir, later.filter((slot) => slot.lastOnRead));

  function reaches(patterns: string[], base: string, path: string, ignorecase = true): boolean {
    const inside = within(launchDir, path) && within(base, path) && path !== base;
    return inside && ignore({ ignorecase }).add(patterns).ignores(relative(base, path));
  }

  function matchPatterns({ slot, file, scope, base, importedFrom }: Waiting): void {
    const { fact, caseFact } = slot.patterns!;
    const facts = target !== undefined && reaches(file.patterns!, base, target) !== reaches(file.patterns!, base, target, false) ? [fact, caseFact] : [fact];
    const params = { patterns: file.patterns!.join(', ') };
    if (file.blank) {
      drop(slot, file, scope, 'blank');
    } else if (target === undefined) {
      place(slot, file, { scope, status: 'CONDITIONAL', when: 'on-read', code: 'needs-target', params, facts: [fact] }, importedFrom);
    } else if (reaches(file.patterns!, base, target)) {
      place(slot, file, { scope, status: 'LOADED', when: 'on-read', code: 'glob-match', params, facts }, importedFrom);
    } else {
      drop(slot, file, scope, 'glob-no-match', params, facts, importedFrom);
    }
  }

  for (let next = waiting.shift(); next; next = waiting.shift()) next();

  function directoriesToward(path: string): string[] {
    const start = fs.stat(path) === 'dir' ? path : parent(path);
    return start === null ? [] : ancestors(start).filter((dir) => within(root, dir) && !walk.includes(dir));
  }

  /** Only directories that hold a candidate. Links to directories are not followed. */
  function directoriesBelow(top: string): string[] {
    const firsts = slots.flatMap((slot) => (slot.folder ? [slot.folder.path] : namesOf.get(slot)!)).map((path) => path.split('/')[0]!.toLowerCase());
    const wanted = new Set(firsts);
    const skipped = new Set((below.mode === 'on-read' ? (below.ignore ?? []) : []).map((path) => join(top, path)));
    if (shared) {
      const { index } = shared;
      const inside = (dir: string): boolean => within(top, dir) && !ancestors(dir).some((up) => skipped.has(up));
      const absolute = (dirs: string[]): string[] => dirs.map((dir) => join(root, dir)).filter(inside);
      for (const dir of absolute(index.unlisted)) list(dir); // adds the note
      return [...new Set(absolute([...wanted].flatMap((name) => index.holders.get(name) ?? [])))].filter((dir) => dir !== top);
    }
    const out: string[] = [];
    const pending = [top];
    for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
      const entries = list(dir);
      if (dir !== top && entries.some((e) => wanted.has(e.name.toLowerCase()))) out.push(dir);
      for (const entry of entries) {
        if (entry.kind !== 'dir' || SKIP_DIRS.has(entry.name)) continue;
        const path = join(dir, entry.name);
        if (!skipped.has(path)) pending.push(path);
      }
    }
    return out;
  }

  // ---- Result ----

  const byPath = (a: ContextUnit, b: ContextUnit): number => byCodeUnit(a.path, b.path);
  loaded.forEach((u, index) => { u.order = index; });
  const present = new Set([...loaded, ...conditional].map((u) => u.path));
  const units = [...loaded, ...conditional.sort(byPath), ...dropped.filter((u) => !present.has(u.path)).sort(byPath)];
  const facts = new Set(units.flatMap((u) => [...u.reason.facts, ...(u.caveat?.facts ?? [])]));
  const assumptions = [...facts].map((id) => spec.facts[id]?.assumption).filter((id) => id !== undefined);
  const loadedWhen = (when: ContextUnit['when']): Size => sum(loaded.filter((u) => u.when === when).map((u) => u.loaded));
  return {
    tool: { id: spec.id, name: spec.name, verifiedVersion: spec.verified.version },
    scenario: {
      launchDir: relative(root, launchDir) || '.',
      target: target === undefined ? null : relative(root, target) || '.',
      scope: scenario.scope,
    },
    units,
    budgets: [...budgets].map(([limit, { max, used }]) => ({ id: limit.id, unit: 'bytes', max, used })),
    totals: { always: loadedWhen('start'), onRead: loadedWhen('on-read'), conditional: sum(conditional.map((u) => u.file)) },
    notes: [...new Set(notes)].sort(byCodeUnit),
    notInspectable: spec.notInspectable,
    assumptions: [...new Set(assumptions)].sort(byCodeUnit),
  };
}

/** Where a path in a result is on disk. */
export function absolutePath(env: Environment, spec: ToolSpec, scenario: Scenario, path: string): string {
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  if (configDir && path.startsWith(`${configLabel}/`)) return join(configDir, path.slice(configLabel.length + 1));
  if (env.home && scenario.scope === 'all' && path.startsWith('~/')) return join(env.home, path.slice(2));
  return join(scenario.root, path);
}

function findConfigDir(env: Environment, spec: ToolSpec, scenario: Scenario): { configDir: string | null; configLabel: string } {
  const none = { configDir: null, configLabel: '' };
  if (scenario.scope === 'repo') return none;
  const resolveEnv = (value: string): string => {
    const path = env.platform === 'win32' ? value.replaceAll('\\', '/') : value;
    return path.startsWith('~/') && env.home ? join(env.home, path.slice(2)) : join(path, '.');
  };
  const custom = spec.configDir.env ? env.env[spec.configDir.env] : undefined;
  if (custom) return { configDir: resolveEnv(custom), configLabel: `$${spec.configDir.env}` };
  if (spec.configDir.xdgSubdir && env.env.XDG_CONFIG_HOME) {
    return {
      configDir: join(resolveEnv(env.env.XDG_CONFIG_HOME), spec.configDir.xdgSubdir),
      configLabel: `$XDG_CONFIG_HOME/${spec.configDir.xdgSubdir}`,
    };
  }
  if (!env.home) return none;
  return { configDir: join(env.home, spec.configDir.default.replace(/^~\//, '')), configLabel: spec.configDir.default };
}

/** Configured names must be plain file names; anything else is ignored. */
function slotNames(env: Environment, slot: Slot, get: (s: NonNullable<Slot['extraNames']>) => string[], notes: string[]): string[] {
  const names = [...slot.names];
  for (const name of slot.extraNames ? get(slot.extraNames) : []) {
    if (name === '' || names.includes(name)) continue;
    const invalid = name === '.' || basename(name) !== name || name === '..' || name.includes('\0');
    if (invalid || (env.platform === 'win32' && /[\\:]/.test(name))) {
      notes.push(`${slot.extraNames!.config} entry ${JSON.stringify(name)} is not a file name and is ignored.`);
    } else {
      names.push(name);
    }
  }
  return names;
}
