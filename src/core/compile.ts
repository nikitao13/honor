import { placeBlock, type Root } from './block.ts';
import { type Budget, spend } from './budget.ts';
import { findCandidates } from './candidates.ts';
import { envFlag, loadConfig } from './config.ts';
import { findConfigDir } from './config-dir.ts';
import { type Shared, SKIP_DIRS } from './file-index.ts';
import { globTest } from './glob.ts';
import { followImports } from './imports.ts';
import { follow } from './links.ts';
import { placeListed } from './listed.ts';
import { patternTest } from './match.ts';
import { ancestors, basename, byCodeUnit, join, parent, relative } from './paths.ts';
import { startPlacing } from './placing.ts';
import { spelled } from './spelling.ts';
import { findCheckout, sameRepoWorktrees } from './trust.ts';
import type { CompiledContext, ContextUnit, Environment, FactId, Limit, ReasonCode, Scenario, Scope, Size, Slot, ToolSpec, Trace } from './types.ts';
import { type Arrival, type Found, leftOutAsBlank, type Params, type Picked, type Waiting, type Work } from './work.ts';

export { absolutePath } from './config-dir.ts';

const sum = (sizes: Size[]): Size =>
  sizes.reduce((a, b) => ({ bytes: a.bytes + b.bytes, estTokens: a.estTokens + b.estTokens }), { bytes: 0, estTokens: 0 });

export const emptyTrace = (): Trace => ({ imports: [], config: [], spent: [], absent: [], tooDeep: [], listed: [] });

/** `shared` changes how long it takes, not the result. */
export function compile(env: Environment, spec: ToolSpec, scenario: Scenario, trace?: Trace, shared?: Shared): CompiledContext {
  const { fs } = env;
  const { root, launchDir, target } = scenario;
  const all = scenario.scope === 'all';
  const home = all ? env.home : null;
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  const within = (dir: string | null, path: string): boolean => {
    if (dir === null) return false;
    const top = dir.endsWith('/') ? dir : `${dir}/`;
    return path.startsWith(top) || `${path}/` === top;
  };
  const display = (path: string): string => {
    if (configDir && within(configDir, path)) return `${configLabel}/${relative(configDir, path)}`;
    if (!within(root, path) && home && within(home, path)) return `~/${relative(home, path)}`;
    return relative(root, path);
  };
  const checkout = findCheckout(env, launchDir);
  const isWorktree = sameRepoWorktrees(env, root);
  const config = loadConfig(env, spec, scenario, configDir, checkout, display, trace);
  const { notes } = config; // shared: reading a setting later can add a note
  if (all && !configDir) notes.push(`No home directory is known, so user files for ${spec.name} were not checked.`);
  const { env: variable, default: usual, desktopApp } = spec.configDir;
  const usualDir = home && join(home, usual.replace(/^~\//, ''));
  const unusedDir = spec.configDir.unusedDefault && configDir !== usualDir ? usualDir : null;
  if (desktopApp && variable && configDir && env.env[variable] && configDir !== usualDir) {
    notes.push(`$${variable} is set here, so honor looked for user files there. If only your terminal sets it, ${desktopApp} may use ${usual} instead.`);
  }

  const realPath = (path: string): string => {
    try {
      return fs.realpath(path);
    } catch {
      return path;
    }
  };
  const identity = (path: string): string => (spec.sameFile === 'real-path' ? spelled(fs, realPath(path)) : path);

  const work: Work = { env, spec, scenario, config, all, home, configDir, unusedDir, within, display, realPath, identity, follow: (path) => follow(fs, [root, home, configDir], path), trace, shared };
  const candidates = findCandidates(work);
  const { choose, pickNamed, namesOf, list } = candidates;

  // ---- What the settings turn off ----

  const asked = spec.mode && config.get(spec.mode.setting);
  const mode = asked === undefined || spec.mode!.values.includes(asked) ? asked : spec.mode!.setting.default;
  const modeOf = (slot: Slot): NonNullable<Slot['modes']>[string] => (mode !== undefined ? (slot.modes?.[mode] ?? 'on') : 'on');
  const budgets = new Map<Limit, Budget>();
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
    const { setting } = spec.excludes;
    const tests = config.get(setting).filter(Boolean).flatMap((entry) => {
      const matches = globTest(entry.replaceAll('\\', '/'));
      if (!matches) config.reject(setting, entry);
      return matches ?? [];
    });
    return (path) => tests.some((matches) => matches(path));
  }

  // ---- Files present at the start ----

  const placing = startPlacing(work, excluded);
  const { loaded, conditional, dropped, reported, placed, drop, dropOthers, place } = placing;
  const byPattern: Waiting[] = [];
  const { placeImports, placeWithImports, waitForApproval, placeWaiting, notInCheckout } = followImports(work, candidates, placing, byPattern);

  /** For a tool with one block: what goes in, and what is placed after it because a file in it can import the same file. */
  const block: Root[] = [];
  const afterBlock: (() => void)[] = [];

  /** A file that no rule adds by itself: the model may pick it, only a person can, or nothing does. */
  const held = (slot: Slot, file: Found, scope: Scope): void => {
    if (slot.trigger) {
      const { load, neverAttached } = slot.trigger.facts;
      const code = file.hold!;
      if (code === 'no-trigger' || code === 'never-attached') drop(slot, file, scope, code, {}, [code === 'no-trigger' ? load : neverAttached]);
      else afterBlock.push(() => { place(slot, file, { scope, status: 'CONDITIONAL', when: 'start', code, params: { trigger: slot.trigger!.key }, facts: [load] }); });
      return;
    }
    place(slot, file, { scope, status: 'CONDITIONAL', when: 'start', code: file.hold!, params: {}, facts: [slot.patterns!.gate!.fact] });
  };

  const launchTarget = work.follow(launchDir);
  /** Where a file of the slot leads when that is outside the launch folder and the tool cares. */
  const leadsOutside = (slot: Slot, file: Found): string | null => {
    if (!slot.linkedOutside || file.blank) return null;
    const to = work.follow(file.path);
    return to === file.path || within(launchDir, to) || within(launchTarget, to) ? null : display(to);
  };

  const start = (slot: Slot, file: Found, scope: Scope, code: ReasonCode, dir: string): void => {
    const base = slot.patterns?.base === 'launch-dir' ? launchDir : dir;
    const arrival: Arrival = { scope, status: 'LOADED', when: 'start', code, params: {}, facts: [slot.fact], base };
    if (slot.insideRepo && scope !== 'user' && !file.blank) {
      const target = work.follow(file.path);
      if (!within(work.follow(config.markerRoot ?? launchDir), target)) {
        drop(slot, file, scope, 'linked-outside', { to: display(target), because: 'repo' }, [slot.insideRepo]);
        return;
      }
    }
    const to = leadsOutside(slot, file);
    if (to !== null && file.patterns) {
      drop(slot, file, scope, 'linked-outside', { to, because: 'patterns' }, [slot.linkedOutside!.never]);
    } else if (to !== null) {
      waitForApproval(slot, file, { ...arrival, status: 'CONDITIONAL', code: 'needs-approval', params: { to }, facts: [slot.linkedOutside!.approval] });
    } else if (file.patterns) {
      byPattern.push({ slot, file, scope, base: arrival.base! });
      if (modeOf(slot) !== 'on-read') placeImports(slot, file, arrival, 1);
    } else if (file.hold && !file.blank) {
      held(slot, file, scope);
    } else if (leftOutAsBlank(slot, file)) {
      drop(slot, file, scope, 'blank');
    } else if (spec.block) {
      block.push({ slot, file, scope, code });
    } else {
      placeWithImports(slot, file, arrival);
    }
  };

  /** The walk can pass these too, but they do not count as project files there. */
  const userFiles = new Set<string>();
  if (configDir) {
    for (const slot of spec.user) {
      for (const picked of choose(slot, configDir)) {
        if (modeOf(slot) === 'off' || (modeOf(slot) === 'on-read' && !picked.winner?.patterns)) {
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
    const own = pickNamed(slot, checkout!.root).winner;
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
  const consider = (slot: Slot, dir: string, scope: Scope, others: string[], use: (file: Found) => void, reads = false): void => {
    if (slot.rootOnly && dir !== root) return;
    const off = offReason(slot);
    const other = off ? null : blocker(slot, others);
    for (const picked of choose(slot, dir)) {
      if (off) dropAll(slot, picked, scope, off.code, off.params ?? {}, off.fact);
      else if (modeOf(slot) === 'on-read' && !reads && !picked.winner?.patterns) dropAll(slot, picked, scope, 'disabled', {}, spec.mode!.fact);
      else if (other) dropAll(slot, picked, scope, 'other-file-present', { winner: display(other.path) }, slot.fallbackFor!.fact);
      else {
        if (picked.winner && inMainCheckout(slot, dir, picked.winner)) drop(slot, picked.winner, scope, 'main-checkout', {}, [slot.mainCheckout!.fact]);
        else if (picked.winner) use(picked.winner);
        dropOthers(slot, picked, scope);
        trace?.absent.push(...picked.absent.filter((path) => !excluded(path)));
      }
    }
  };

  const sharing = new Map<Limit, { slot: Slot; file: Found; scope: Scope }[]>();
  const keepsNearest = spec.walk.keepsDuplicate === 'nearest';
  const userCount = loaded.length;
  for (const dir of keepsNearest ? walk.toReversed() : walk) {
    for (const slot of slots) {
      const limit = limitOf(slot);
      consider(slot, dir, scopeOf(slot), walk, (file) => {
        if (limit) sharing.set(limit, [...(sharing.get(limit) ?? []), { slot, file, scope: scopeOf(slot) }]);
        else if (!file.bytes) drop(slot, file, scopeOf(slot), 'unreadable');
        else start(slot, file, scopeOf(slot), 'on-walk', dir);
      });
    }
  }
  if (keepsNearest) loaded.push(...loaded.splice(userCount).reverse());
  for (const [limit, files] of sharing) {
    spend(work, placing, limit, budgets.get(limit)!, files, (slot, file, scope) => start(slot, file, scope, 'on-walk', parent(file.path)!));
  }
  const blockTokens = spec.block ? placeBlock(work, candidates, placing, block, notInCheckout) : 0;
  afterBlock.forEach((placeHeld) => placeHeld());
  placeListed(work, candidates, placing);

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
        // A file that the search below misses is still opened by path when the tool starts in its folder.
        const misnamed = below.mode === 'on-read' && below.exactNames !== undefined && !slot.folder && !namesOf(slot).includes(basename(file.path));
        const found = reads && !misnamed;
        const facts = misnamed ? [below.fact, below.exactNames!.fact] : [below.fact];
        const to = found ? leadsOutside(slot, file) : null;
        if (to !== null) {
          drop(slot, file, scope, 'linked-outside', { to, because: 'nested' }, [slot.linkedOutside!.never]);
        } else if (file.patterns && found) {
          nested.push({ slot, file, scope, base: dir });
          placeImports(slot, file, onRead, 1);
        } else if (file.hold && found && !file.blank) {
          held(slot, file, scope);
        } else if (file.hold === 'no-trigger' || file.hold === 'never-attached') {
          held(slot, file, scope);
        } else if (leftOutAsBlank(slot, file)) {
          drop(slot, file, scope, 'blank');
        } else if (!file.bytes) {
          drop(slot, file, scope, 'unreadable');
        } else if (found) {
          placeWithImports(slot, file, onRead);
        } else if (target === undefined) {
          place(slot, file, { scope, status: 'CONDITIONAL', when: 'start', code: 'needs-launch-dir', params: { launchDir: from }, facts });
        } else {
          drop(slot, file, scope, 'not-on-launch-path', { launchDir: from }, facts);
        }
      }, reads);
    }
    nested.forEach(matchPatterns);
  };
  for (const dir of further) explore(dir, later.filter((slot) => !slot.lastOnRead));
  byPattern.forEach(matchPatterns);
  for (const dir of further) explore(dir, later.filter((slot) => slot.lastOnRead));

  function reaches(patterns: string[], base: string, path: string, anchored: boolean, ignorecase = true): boolean {
    const inside = within(launchDir, path) && within(base, path) && path !== base;
    return inside && patternTest(patterns, { anchored, ignorecase })(relative(base, path));
  }

  function matchPatterns({ slot, file, scope, base, importedFrom }: Waiting): void {
    const { fact, caseFact, anchored = false } = slot.patterns!;
    const facts = target !== undefined && reaches(file.patterns!, base, target, anchored) !== reaches(file.patterns!, base, target, anchored, false) ? [fact, caseFact] : [fact];
    const params = { patterns: file.patterns!.join(', ') };
    if (file.blank) {
      drop(slot, file, scope, 'blank');
    } else if (target === undefined) {
      place(slot, file, { scope, status: 'CONDITIONAL', when: 'on-read', code: 'needs-target', params, facts: [fact] }, importedFrom);
    } else if (reaches(file.patterns!, base, target, anchored)) {
      place(slot, file, { scope, status: 'LOADED', when: 'on-read', code: 'glob-match', params, facts }, importedFrom);
    } else {
      drop(slot, file, scope, 'glob-no-match', params, facts, importedFrom);
    }
  }

  placeWaiting();

  function directoriesToward(path: string): string[] {
    const start = fs.stat(path) === 'dir' ? path : parent(path);
    return start === null ? [] : ancestors(start).filter((dir) => within(root, dir) && !walk.includes(dir));
  }

  function noteWorktrees(dirs: string[]): void {
    if (dirs.length === 0) return;
    const named = dirs.map((dir) => relative(root, dir)).sort(byCodeUnit).join(', ');
    notes.push(`Skipped linked git worktrees (${named}) — run honor inside one or pass --cwd.`);
  }

  /** Only directories that hold a candidate. Links to directories and linked worktrees are not followed. */
  function directoriesBelow(top: string): string[] {
    const firsts = slots.filter((slot) => !slot.rootOnly).flatMap((slot) => (slot.folder ? [slot.folder.path] : namesOf(slot))).map((path) => path.split('/')[0]!.toLowerCase());
    const wanted = new Set(firsts);
    const skipped = new Set((below.mode === 'on-read' ? (below.ignore ?? []) : []).map((path) => join(top, path)));
    if (shared) {
      const { index } = shared;
      // Asked for every folder from every folder, so it compares text and splits no paths.
      const start = relative(root, top);
      const leftOut = [...skipped].map((path) => relative(root, path));
      const below = (dir: string, of: string): boolean => of === '' || dir === of || dir.startsWith(`${of}/`);
      const reached = (dir: string): boolean => (dir === '.' ? start === '' : below(dir, start) && !leftOut.some((path) => below(dir, path)));
      // The index may have walked into worktrees, or left them out already.
      const found = (index.holders.get('.git') ?? []).filter((dir) => dir !== '.' && reached(dir) && isWorktree(join(root, dir)));
      const worktrees = [...new Set([...found, ...index.worktrees.filter(reached)])].filter((dir) => dir !== start);
      const outermost = worktrees.filter((dir) => !worktrees.some((other) => other !== dir && below(dir, other)));
      noteWorktrees(outermost.map((dir) => join(root, dir)));
      const inside = (dir: string): boolean => reached(dir) && !outermost.some((path) => below(dir, path));
      const absolute = (dirs: string[]): string[] => dirs.filter(inside).map((dir) => join(root, dir));
      for (const dir of absolute(index.unlisted)) list(dir); // adds the note
      return [...new Set(absolute([...wanted].flatMap((name) => index.holders.get(name) ?? [])))].filter((dir) => dir !== top);
    }
    const out: string[] = [];
    const worktrees: string[] = [];
    const pending = [top];
    for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
      const entries = list(dir);
      if (dir !== top && entries.some((e) => e.name === '.git' && e.kind !== 'dir') && isWorktree(dir)) {
        worktrees.push(dir);
        continue;
      }
      if (dir !== top && entries.some((e) => wanted.has(e.name.toLowerCase()))) out.push(dir);
      for (const entry of entries) {
        if (entry.kind !== 'dir' || SKIP_DIRS.has(entry.name)) continue;
        const path = join(dir, entry.name);
        if (!skipped.has(path)) pending.push(path);
      }
    }
    noteWorktrees(worktrees);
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
    budgets: [
      ...[...budgets].map(([limit, { max, used }]) => ({ id: limit.id, unit: 'bytes' as const, max, used })),
      ...(spec.block ? [{ id: spec.block.budget.id, unit: 'tokens' as const, max: spec.block.budget.max, used: blockTokens }] : []),
    ],
    totals: { always: loadedWhen('start'), onRead: loadedWhen('on-read'), conditional: sum(conditional.map((u) => u.file)) },
    notes: [...new Set(notes)].sort(byCodeUnit),
    notInspectable: spec.notInspectable,
    assumptions: [...new Set(assumptions)].sort(byCodeUnit),
  };
}
