import { spelled } from '../core/spelling.ts';
import { cachedFs } from '../core/cached-fs.ts';
import { compile, emptyTrace } from '../core/compile.ts';
import { type FileIndex, ignoredFolders, indexFiles, share } from '../core/file-index.ts';
import { basename, byCodeUnit, join, relative } from '../core/paths.ts';
import type { Environment, Scenario, ToolSpec } from '../core/types.ts';
import { diagnose } from './engine.ts';
import { imports } from './imports.ts';
import { information } from './information.ts';
import { patterns } from './patterns.ts';
import { onDisk } from './read.ts';
import { relations } from './relations.ts';
import { sizes } from './sizes.ts';
import type { Diagnostic, Repo, RuleSet, Run } from './types.ts';

const RULE_SETS: RuleSet[] = [sizes, imports, patterns, relations, information];

export interface CheckResult {
  /** Relative to the root, '.' first. */
  launchDirs: string[];
  diagnostics: Diagnostic[];
  notes: string[];
  /** Instruction files that at least one tool looks at. */
  files: number;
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
  const inIgnored = ignoredFolders(env.fs, root);
  const skip = scope === 'all' || (only !== undefined && inIgnored(only)) ? () => false : inIgnored;
  const visible = (path: string): boolean => !ignored.some((dir) => `/${path}/`.includes(`/${dir}/`));
  const all = indexFiles(env.fs, root, skip);
  const index: FileIndex = { ...all, dirs: all.dirs.filter(visible), files: all.files.filter(visible), brokenLinks: all.brokenLinks.filter(visible) };

  const shared = share(all);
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
  const files = new Set(runs.flatMap((run) => run.result.units
    .filter((u) => u.reason.code !== 'missing' && u.reason.code !== 'remote-url')
    .map((u) => spelled(env.fs, onDisk(repo, run, u.path)))));
  return {
    launchDirs: [only ?? '.', ...others],
    diagnostics: diagnose(findings, specs.map((s) => s.id)),
    notes: [...new Set(runs.flatMap((r) => r.result.notes))].filter((n) => !reported.has(n)).sort(byCodeUnit),
    files: files.size,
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
