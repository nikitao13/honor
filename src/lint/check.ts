import { cachedFs } from '../core/cached-fs.ts';
import { compile, emptyTrace } from '../core/compile.ts';
import { type FileIndex, gitignored, indexFiles, share } from '../core/file-index.ts';
import { basename, byCodeUnit, join, relative } from '../core/paths.ts';
import { sameRepoWorktrees } from '../core/trust.ts';
import type { Environment, Scenario, ToolSpec } from '../core/types.ts';
import { diagnose } from './engine.ts';
import { imports } from './imports.ts';
import { information } from './information.ts';
import { patterns } from './patterns.ts';
import { relations } from './relations.ts';
import { semantic } from './semantic.ts';
import { sizes } from './sizes.ts';
import type { Diagnostic, Repo, RuleSet, Run } from './types.ts';

const RULE_SETS: RuleSet[] = [sizes, imports, patterns, relations, information, semantic];

export interface CheckResult {
  /** Relative to the root, '.' first. */
  launchDirs: string[];
  diagnostics: Diagnostic[];
  notes: string[];
  /** What each tool loads when started in the first of `launchDirs`. */
  atStart: Run[];
}

/** `launchDir`: check only that folder. Default: the root and every folder with instruction files. */
export function check(given: Environment, specs: ToolSpec[], options: { root: string; scope: Scenario['scope']; launchDir?: string }): CheckResult {
  const { root, scope } = options;
  const env = { ...given, fs: cachedFs(given.fs) };
  const ignored = [...new Set(specs.flatMap((s) => (s.belowLaunchDir.mode === 'on-read' ? (s.belowLaunchDir.ignore ?? []) : [])))];
  const only = options.launchDir === undefined ? undefined : relative(root, options.launchDir) || '.';
  // A fresh checkout has no gitignored folders. They count when personal files do, or when one is asked about.
  const left = gitignored(env.fs, root);
  const everything = scope === 'all' || (only !== undefined && left.folder(only));
  const skip = everything ? () => false : left.folder;
  const visible = (path: string): boolean => !ignored.some((dir) => `/${path}/`.includes(`/${dir}/`));
  const linked = sameRepoWorktrees(env, root);
  // One that the check was asked to start in, or in a folder of, is searched.
  const worktree = (path: string): boolean => !(only !== undefined && `${only}/`.startsWith(`${path}/`)) && linked(join(root, path));
  const all = indexFiles(env.fs, root, skip, worktree);
  const index: FileIndex = { ...all, dirs: all.dirs.filter(visible), files: all.files.filter(visible), brokenLinks: all.brokenLinks.filter(visible) };

  const shared = share(all, everything ? undefined : left.file);
  const start = (dir: string): Run[] => specs.map((spec) => {
    const scenario: Scenario = { root, launchDir: join(root, dir), scope };
    const trace = emptyTrace();
    return { spec, scenario, launchDir: dir, trace, result: compile(env, spec, scenario, trace, shared) };
  });
  const first = start(only ?? '.');
  const others = only === undefined ? launchDirs(specs, index, first).filter(visible) : [];
  const runs = [...first, ...others.flatMap(start)];

  const repo: Repo = { env, root, scope, specs, index, shared, runs };
  const findings = RULE_SETS.flatMap((rules) => rules(repo)).filter((f) => visible(f.path) && !skip(f.path.slice(0, Math.max(0, f.path.lastIndexOf('/')))));
  const reported = new Set(runs.flatMap((r) => r.trace.config.map((c) => c.note)));
  return {
    launchDirs: [only ?? '.', ...others],
    diagnostics: diagnose(findings, specs.map((s) => s.id)),
    notes: [...new Set(runs.flatMap((r) => r.result.notes))].filter((n) => !reported.has(n)).sort(byCodeUnit),
    atStart: first,
  };
}

/** Folders below the root that hold an instruction file, whether named in a spec or in config. */
function launchDirs(specs: ToolSpec[], index: FileIndex, atRoot: Run[]): string[] {
  const names = [...new Set(specs.flatMap((s) => s.slots.flatMap((slot) => slot.names)))].sort((a, b) => b.length - a.length);
  const dirs = new Set<string>();
  for (const path of index.files) {
    const name = names.find((n) => `/${path}`.endsWith(`/${n}`));
    if (name !== undefined && path !== name) dirs.add(path.slice(0, -name.length - 1));
  }
  for (const { result } of atRoot) {
    for (const { reason } of result.units) if (reason.code === 'needs-launch-dir') dirs.add(String(reason.params.launchDir));
  }
  return [...dirs].filter((dir) => !basename(dir).startsWith('.')).sort(byCodeUnit);
}
