import { loadConfig } from './config.ts';
import { ancestors, basename, byCodeUnit, isOutside, join, parent, relative } from './paths.ts';
import { isBlank, lineAt, lineCount, segmentsOf, splitsCharacter, trimmedRange } from './text.ts';
import type {
  CompiledContext, ContextUnit, Environment, FactId, Limit, LoadStatus, Reason, ReasonCode, Scenario, Scope, Segment, Size, Slot, ToolSpec,
  TruncationInfo,
} from './types.ts';

const SKIP_DIRS = new Set(['.git', 'node_modules']);

const KINDS: Record<ReasonCode, Reason['kind']> = {
  'user-file': 'loaded', 'on-walk': 'loaded',
  'needs-launch-dir': 'conditional',
  overridden: 'by-design', blank: 'by-design', 'not-on-launch-path': 'by-design', untrusted: 'by-design', disabled: 'by-design',
  cut: 'loss', 'blank-shadow': 'loss', 'over-budget': 'loss', unreadable: 'loss', 'sibling-unreadable': 'loss',
};

interface Found { path: string; bytes: Uint8Array | null; blank: boolean }
interface Picked { winner: Found | null; others: { file: Found; code: ReasonCode }[] }

const sizeOf = (bytes: number): Size => ({ bytes, estTokens: Math.ceil(bytes / 4) });
const sum = (sizes: Size[]): Size =>
  sizes.reduce((a, b) => ({ bytes: a.bytes + b.bytes, estTokens: a.estTokens + b.estTokens }), { bytes: 0, estTokens: 0 });

export function compile(env: Environment, spec: ToolSpec, scenario: Scenario): CompiledContext {
  const { fs } = env;
  const { root, launchDir } = scenario;
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  const display = (path: string): string => {
    const inConfig = configDir ? relative(configDir, path) : '..';
    return isOutside(inConfig) ? relative(root, path) : `${configLabel}/${inConfig}`;
  };
  const config = loadConfig(env, spec, scenario, configDir, display);
  const { notes } = config; // shared: reading a setting later can add a note
  if (scenario.scope === 'all' && !configDir) notes.push(`No home directory is known, so user files for ${spec.name} were not checked.`);

  const loaded: ContextUnit[] = [];
  const conditional: ContextUnit[] = [];
  const dropped: ContextUnit[] = [];
  const seen = new Set<string>();

  const unit = (
    slot: Slot, file: Found, scope: Scope, status: LoadStatus, code: ReasonCode,
    extra: { params?: Reason['params']; facts?: FactId[]; segments?: Segment[]; truncation?: TruncationInfo } = {},
  ): ContextUnit => {
    const bytes = file.bytes ?? new Uint8Array();
    const segments = extra.segments ?? segmentsOf(bytes, [[bytes.length, code === 'over-budget' ? 'cut' : 'unloaded']]);
    const path = display(file.path);
    seen.add(file.path);
    return {
      id: `${slot.id}:${path}`,
      path,
      outsideRepo: isOutside(relative(root, file.path)),
      scope,
      status,
      order: null,
      reason: { code, kind: KINDS[code], params: extra.params ?? {}, facts: extra.facts ?? [slot.fact] },
      file: sizeOf(bytes.length),
      loaded: sizeOf(segments.reduce((n, s) => (s.fate === 'loaded' ? n + s.end - s.start : n), 0)),
      segments,
      ...(extra.truncation ? { truncation: extra.truncation } : {}),
    };
  };
  const drop = (slot: Slot, file: Found, scope: Scope, code: ReasonCode, params: Reason['params'] = {}, facts?: FactId[]): void => {
    dropped.push(unit(slot, file, scope, 'DROPPED', code, { params, ...(facts ? { facts } : {}) }));
  };
  const dropOthers = (slot: Slot, picked: Picked, scope: Scope): void => {
    for (const { file, code } of picked.others) {
      drop(slot, file, scope, code, picked.winner ? { winner: display(picked.winner.path) } : {});
    }
  };

  const read = (path: string): Found => {
    let bytes: Uint8Array | null = null;
    try {
      bytes = fs.readFile(path);
    } catch { /* reported as unreadable */ }
    return { path, bytes, blank: bytes !== null && isBlank(bytes) };
  };

  const pick = (slot: Slot, names: string[], dir: string): Picked => {
    const picked: Picked = { winner: null, others: [] };
    for (const name of names) {
      const path = join(dir, name);
      if (fs.stat(path) !== 'file') continue;
      const file = read(path);
      if (picked.winner) {
        const code = !picked.winner.blank ? 'overridden' : file.blank ? 'blank' : 'blank-shadow';
        picked.others.push({ file, code });
      } else if (slot.accept === 'non-blank' && (file.blank || !file.bytes)) {
        picked.others.push({ file, code: file.blank ? 'blank' : 'unreadable' });
      } else {
        picked.winner = file;
      }
    }
    return picked;
  };

  const load = (slot: Slot, file: Found, scope: Scope, code: ReasonCode): void => {
    const bytes = file.bytes!;
    const [start, end] = slot.trim ? trimmedRange(bytes) : [0, bytes.length];
    const segments = segmentsOf(bytes, [[start, 'stripped'], [end, 'loaded'], [bytes.length, 'stripped']]);
    loaded.push(unit(slot, file, scope, 'LOADED', code, { segments }));
  };

  // User files.
  if (configDir) {
    for (const slot of spec.user) {
      const picked = pick(slot, slot.names, configDir);
      if (picked.winner?.blank) drop(slot, picked.winner, 'user', 'blank');
      else if (picked.winner) load(slot, picked.winner, 'user', 'user-file');
      dropOthers(slot, picked, 'user');
    }
  }

  // Project files, from the root down to the launch directory.
  const up = ancestors(launchDir);
  const chain = config.markerRoot === null ? [launchDir] : up.slice(0, up.indexOf(config.markerRoot) + 1).reverse();
  const walk = scenario.scope === 'repo' ? chain.filter((dir) => !isOutside(relative(root, dir))) : chain;
  const budgets = new Map<Limit, { max: number; used: number }>();
  for (const limit of spec.limits) budgets.set(limit, { max: config.get(limit.max), used: 0 });
  const limitOf = (slot: Slot): Limit | undefined => spec.limits.find((l) => l.slots.includes(slot.id));

  const namesOf = new Map(spec.slots.map((slot) => [slot, slotNames(env, slot, config.get, notes)] as const));
  const offReason = (slot: Slot): { code: ReasonCode; fact: FactId } | null => {
    if (config.untrusted) return { code: 'untrusted', fact: spec.trust.fact };
    const limit = limitOf(slot);
    return limit?.zeroDisables && budgets.get(limit)!.max === 0 ? { code: 'disabled', fact: limit.fact } : null;
  };
  const dropAll = (slot: Slot, picked: Picked, scope: Scope, off: { code: ReasonCode; fact: FactId }): void => {
    const files = [...(picked.winner ? [picked.winner] : []), ...picked.others.map((o) => o.file)];
    for (const file of files) drop(slot, file, scope, off.code, {}, [off.fact]);
  };

  for (const slot of spec.slots) {
    const off = offReason(slot);
    const winners: Found[] = [];
    for (const dir of walk) {
      const picked = pick(slot, namesOf.get(slot)!, dir);
      if (off) {
        dropAll(slot, picked, 'project', off);
        continue;
      }
      if (picked.winner) winners.push(picked.winner);
      dropOthers(slot, picked, 'project');
    }
    loadShared(slot, winners);
  }

  function loadShared(slot: Slot, winners: Found[]): void {
    const limit = limitOf(slot);
    const budget = limit ? budgets.get(limit)! : { max: Infinity, used: 0 };
    // Reading stops once the budget is spent, so a later unreadable file does no harm.
    let spent = budget.used;
    const broken = winners.find((file) => {
      if (spent >= budget.max) return false;
      if (!file.bytes) return true;
      const kept = file.bytes.subarray(0, budget.max - spent);
      if (!isBlank(kept)) spent += kept.length;
      return false;
    });
    for (const file of winners) {
      if (file.blank) {
        drop(slot, file, 'project', 'blank');
      } else if (broken && slot.readErrorDropsAll) {
        const code = file.bytes ? 'sibling-unreadable' : 'unreadable';
        drop(slot, file, 'project', code, file.bytes ? { cause: display(broken.path) } : {}, [slot.readErrorDropsAll.fact]);
      } else {
        spend(slot, file, limit, budget);
      }
    }
  }

  function spend(slot: Slot, file: Found, limit: Limit | undefined, budget: { max: number; used: number }): void {
    const left = budget.max - budget.used;
    const usedBefore = budget.used;
    const exhausted = limit !== undefined && (left === 0 || (file.bytes !== null && isBlank(file.bytes.subarray(0, left))));
    if (exhausted) {
      drop(slot, file, 'project', 'over-budget', { max: budget.max, usedBefore }, [limit.fact]);
      return;
    }
    if (!file.bytes) {
      drop(slot, file, 'project', 'unreadable');
      return;
    }
    const { bytes } = file;
    budget.used += Math.min(left, bytes.length);
    if (!limit || bytes.length <= left) {
      load(slot, file, 'project', 'on-walk');
      return;
    }
    const truncation: TruncationInfo = {
      limitId: limit.id,
      unit: 'bytes',
      max: budget.max,
      usedBefore,
      keptBytes: left,
      lostBytes: bytes.length - left,
      cutLine: lineAt(bytes, left),
      totalLines: lineCount(bytes),
      splitsCharacter: splitsCharacter(bytes, left),
    };
    const segments = segmentsOf(bytes, [[left, 'loaded'], [bytes.length, 'cut']]);
    const params = { max: budget.max, usedBefore };
    loaded.push(unit(slot, file, 'project', 'TRUNCATED', 'cut', { params, facts: [limit.fact], segments, truncation }));
  }

  // Files that would need another launch directory.
  const { target } = scenario;
  const others = target === undefined ? directoriesBelow(launchDir) : directoriesToward(target);
  for (const slot of spec.slots) {
    const off = offReason(slot);
    for (const dir of others) {
      const names = namesOf.get(slot)!.filter((name) => !seen.has(join(dir, name)));
      const picked = pick(slot, names, dir);
      if (off) {
        dropAll(slot, picked, 'nested', off);
        continue;
      }
      const extra = { params: { launchDir: relative(root, dir) || '.' }, facts: [spec.belowLaunchDir.fact] };
      if (picked.winner?.blank) drop(slot, picked.winner, 'nested', 'blank');
      else if (picked.winner && target === undefined) {
        conditional.push(unit(slot, picked.winner, 'nested', 'CONDITIONAL', 'needs-launch-dir', extra));
      } else if (picked.winner) {
        drop(slot, picked.winner, 'nested', 'not-on-launch-path', extra.params, extra.facts);
      }
      dropOthers(slot, picked, 'nested');
    }
  }

  function directoriesToward(path: string): string[] {
    const start = fs.stat(path) === 'dir' ? path : parent(path);
    return start === null ? [] : ancestors(start).filter((dir) => !isOutside(relative(root, dir)) && !walk.includes(dir));
  }

  /** Only directories that hold a candidate. Links to directories are not followed. */
  function directoriesBelow(top: string): string[] {
    const wanted = new Set([...namesOf.values()].flat().map((name) => name.toLowerCase()));
    const out: string[] = [];
    const pending = [top];
    for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
      let entries: ReturnType<typeof fs.readdir>;
      try {
        entries = fs.readdir(dir);
      } catch {
        notes.push(`${display(dir) || '.'} could not be listed, so files below it were not checked.`);
        continue;
      }
      if (dir !== top && entries.some((e) => wanted.has(e.name.toLowerCase()))) out.push(dir);
      for (const entry of entries) {
        if (entry.kind === 'dir' && !SKIP_DIRS.has(entry.name)) pending.push(join(dir, entry.name));
      }
    }
    return out;
  }

  const byPath = (a: ContextUnit, b: ContextUnit): number => byCodeUnit(a.path, b.path);
  loaded.forEach((u, index) => { u.order = index; });
  const units = [...loaded, ...conditional.sort(byPath), ...dropped.sort(byPath)];
  const facts = new Set(units.flatMap((u) => u.reason.facts));
  const assumptions = [...facts].map((id) => spec.facts[id]?.assumption).filter((id) => id !== undefined);
  return {
    tool: { id: spec.id, name: spec.name, verifiedVersion: spec.verified.version },
    scenario: {
      launchDir: relative(root, launchDir) || '.',
      target: target === undefined ? null : relative(root, target) || '.',
      scope: scenario.scope,
    },
    units,
    budgets: [...budgets].map(([limit, { max, used }]) => ({ id: limit.id, unit: 'bytes', max, used })),
    totals: { always: sum(loaded.map((u) => u.loaded)), conditional: sum(conditional.map((u) => u.file)) },
    notes: [...new Set(notes)].sort(byCodeUnit),
    notInspectable: spec.notInspectable,
    assumptions: [...new Set(assumptions)].sort(byCodeUnit),
  };
}

function findConfigDir(env: Environment, spec: ToolSpec, scenario: Scenario): { configDir: string | null; configLabel: string } {
  const none = { configDir: null, configLabel: '' };
  if (scenario.scope === 'repo') return none;
  const custom = env.env[spec.configDir.env];
  if (custom) {
    const path = env.platform === 'win32' ? custom.replaceAll('\\', '/') : custom;
    return { configDir: join(path, '.'), configLabel: `$${spec.configDir.env}` };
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
