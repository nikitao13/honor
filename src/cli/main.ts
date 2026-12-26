import { parseArgs } from 'node:util';
import pkg from '../../package.json' with { type: 'json' };
import { cachedFs } from '../core/cached-fs.ts';
import { absolutePath, compile } from '../core/compile.ts';
import { ancestors, basename, isOutside, join, parent, relative } from '../core/paths.ts';
import { decode } from '../core/text.ts';
import type { Environment, Scenario, ToolSpec } from '../core/types.ts';
import { why } from '../core/why.ts';
import { check } from '../lint/check.ts';
import { versionDiagnostics } from '../lint/versions.ts';
import { applyIgnores, loadRc, RcError, tryLoadOwnLayout } from '../lint/config.ts';
import { specs } from '../specs/index.ts';
import { budgetJson, budgetText, budgetWorstJson, budgetWorstText } from '../views/budget.ts';
import { githubAnnotations, githubStepSummary, sarifJson } from '../views/ci.ts';
import { checkText, summarise } from '../views/check.ts';
import { explainData, explainRule } from '../views/explain.ts';
import { compileText } from '../views/compile.ts';
import { diff, diffJson, diffText } from '../views/diff.ts';
import { type Layout, LAYOUTS, summaryJson, summaryText } from '../views/summary.ts';
import type { ViewContext } from '../views/style.ts';
import { whyJson, whyText } from '../views/why.ts';
import { wrap } from '../views/wrap.ts';

export interface Io extends Environment {
  cwd: string;
  /** Whether output goes to a terminal. */
  tty: boolean;
  /** Width of the terminal, if there is one. */
  columns?: number | undefined;
  out(text: string): void;
  err(text: string): void;
  /** Appends Markdown to $GITHUB_STEP_SUMMARY. Only set by a caller that may write there. */
  writeSummary?(markdown: string): void;
}

const EXIT = { ok: 0, errors: 1, warnings: 2, noMatch: 3, usage: 64, noInput: 66, internal: 70 } as const;

class Failure extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}
const usage = (message: string): Failure => new Failure(EXIT.usage, message);

type Mode = 'check' | 'list' | 'diff' | 'find' | 'budget';

/** Flags that only one mode understands. */
const OWN_FLAGS: Record<string, Mode> = { strict: 'check', 'fail-on-dropped': 'check', layout: 'check', all: 'check', quiet: 'check', 'only-errors': 'check', 'detect-versions': 'check', 'only-diff': 'diff', worst: 'budget' };

const HELP = `honor shows which agent instructions each coding tool really loads.

Usage
  honor                            in a terminal, open a menu of everything below;
                                   in CI, hooks and pipes, run the check
  honor --check [options]          look for lost instructions in every folder, and show
                                   which files each tool loads
  honor --list [target]            list what each tool loads, and why the rest is left out
  honor --diff <a,b>               compare which files two tools load
  honor --find <text> [target]     find a rule and see which tools get it
  honor --budget                   how much each tool always loads
  honor --explain <rule>           what a rule such as HN201 means, and how to ignore it (works offline)

  target             a file or folder being worked on (with --list and --find)

Options
  --tool <list>      tools to show: ${specs.map((s) => s.id).join(', ')} (default: all)
                     cursor  the Grok Build app, formerly Cursor
                     antigravity  the agy program and the Antigravity app
  --cwd <dir>        folder the agent is started in (default: repo root)
  --root <dir>       repo root (default: nearest folder with .git)
  --scope repo|all   repo ignores home files and anything above the repo
                     (default: repo for the check; otherwise all, or repo when CI is set)
  --layout <name>    how the check shows what each tool loads: table (default),
                     list or tools; "layout" in ~/.honorrc.json keeps your choice
  --all              show every finding and every file, without the usual limits (the check)
  --quiet            show only errors; the exit code still counts everything (the check)
  --only-errors      the same as --quiet
  --detect-versions  also note tools whose installed version differs from the verified one (HN902, info only;
                     reads the tool's files, runs no program; the check)
  --only-diff        hide files that both tools load the same way (with --diff)
  --worst            with --budget, show the folder where each tool loads the most
  --strict           exit 2 when the check has warnings
  --fail-on-dropped  exit 1 on any loss, even one reported as a warning
  --format <name>    text (default), json, github or sarif; github and sarif are for the check
                     github prints workflow annotations and fills $GITHUB_STEP_SUMMARY; sarif prints SARIF 2.1.0
  --json             print JSON, the same as --format json
  --color auto|always|never
  --ascii            use plain ASCII symbols
  --version, --help

Exit codes: 0 ok, 1 the check found errors, 2 --strict and the check found warnings, 3 --find found no match,
  64 bad arguments, 66 path not found or unusable, 70 internal error
`;

export function main(argv: string[], io: Io): number {
  try {
    const { text, code } = run(argv, io);
    const columns = io.tty ? (io.columns || 80) : undefined;
    io.out(columns && formatOf(argv) === 'text' ? wrap(text, columns) : text);
    return code;
  } catch (error) {
    const code = error instanceof Failure ? error.code : error instanceof RcError ? EXIT.noInput : EXIT.internal;
    const message = error instanceof Error ? error.message : String(error);
    const format = formatOf(argv);
    if (format === 'json') io.out(json({ schema: 1, exitCode: code, error: message }));
    else if (format === 'github') io.out(`::error title=honor::${message.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')}\n`);
    else if (format === 'sarif') io.out(json({ ...sarifJson({ diagnostics: [], notes: [], version: pkg.version }), runs: [{ tool: { driver: { name: 'honor', version: pkg.version } }, results: [], invocations: [{ executionSuccessful: false, exitCode: code, toolExecutionNotifications: [{ level: 'error', message: { text: message } }] }] }] }));
    else io.err(`honor: ${code === EXIT.internal ? 'internal error: ' : ''}${message}\n`);
    return code;
  }
}

const ok = (text: string) => ({ text, code: EXIT.ok });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function run(argv: string[], given: Io): { text: string; code: number } {
  const parsed = parse(argv);
  const { positionals } = parsed;
  const { tool: tools, ...others } = parsed.values;
  const values = { ...others, ...(tools && { tool: tools.join(',') }) };
  if (values.version) return ok(`${pkg.version}\n`);
  if (values.help) return ok(HELP);
  const format = oneOf('--format', values.format ?? (values.json ? 'json' : 'text'), ['text', 'json', 'github', 'sarif']);
  if (values.json && values.format !== undefined && values.format !== 'json') throw usage(`--json cannot be combined with --format ${values.format}`);
  values.json = format === 'json';

  if (values.explain !== undefined) {
    if (Object.keys(values).some((k) => k !== 'explain' && k !== 'json' && k !== 'format' && k !== 'color' && k !== 'ascii') || positionals.length > 0) throw usage('--explain stands alone; it only takes --json, --color and --ascii');
    const colour = oneOf('--color', values.color ?? 'auto', ['auto', 'always', 'never']);
    const auto = given.tty && !given.env.NO_COLOR && given.env.TERM !== 'dumb';
    const style = { ascii: values.ascii ?? needsAscii(given), colour: colour === 'always' || (colour === 'auto' && auto) };
    const data = explainData(values.explain);
    if (data === null) throw usage(`unknown rule ${values.explain}; rules look like HN201`);
    return ok(values.json ? json({ schema: 1, honor: pkg.version, command: 'explain', exitCode: EXIT.ok, ...data }) : explainRule(values.explain, style)!);
  }

  const io = { ...given, fs: cachedFs(given.fs) };
  const modes = (['check', 'list', 'diff', 'find', 'budget'] as const).filter((m) => values[m] !== undefined);
  if (modes.length > 1) throw usage(`${modes.map((m) => `--${m}`).join(' and ')} cannot be used together`);
  const command: Mode = modes[0] ?? 'check';
  for (const [flag, owner] of Object.entries(OWN_FLAGS)) {
    if (flag in values && owner !== command) throw usage(`--${flag} only applies to the check, which runs when no other mode is given`);
  }
  if (command !== 'check' && (format === 'github' || format === 'sarif')) throw usage(`--format ${format} only applies to the check, which runs when no other mode is given`);
  const query = command === 'find' ? values.find! : null;
  if (query !== null && (query.trim() === '' || /[\r\n]/.test(query))) throw usage('--find needs the text to look for, on one line');
  const [target, ...rest] = positionals;
  if (target === 'check' && command === 'check') throw usage('there is no check command; use honor --check');
  if (target !== undefined && command !== 'list' && command !== 'find') throw usage(`a target only works with --list or --find`);
  if (rest.length > 0) throw usage(`only one target is allowed${query === null ? '' : '; put quotes around the text to look for'}`);

  const colour = oneOf('--color', values.color ?? 'auto', ['auto', 'always', 'never']);
  if (command === 'diff' && values.tool !== undefined) throw usage('--diff names its own two tools, so leave out --tool');
  const layout = values.layout === undefined ? null : oneOf('--layout', values.layout, [...LAYOUTS]);
  const pair = command === 'diff' ? choosePair(values.diff!) : null;
  const flagged = pair ?? (values.tool === undefined ? null : chooseTools(values.tool));
  const scenario = findScenario(io, { ...values, target, scope: values.scope ?? (command === 'check' ? 'repo' : undefined) });
  const auto = io.tty && !io.env.NO_COLOR && io.env.TERM !== 'dumb';
  const style = { ascii: values.ascii ?? needsAscii(io), colour: colour === 'always' || (colour === 'auto' && auto) };
  const columns = io.tty ? (io.columns || 80) : Infinity;
  const slashCwd = io.platform === 'win32' ? io.cwd.replaceAll('\\', '/') : io.cwd;
  const displayCwd = (() => {
    try { return io.fs.realpath(slashCwd); } catch { return slashCwd; }
  })();
  const viewCtx: ViewContext = { cwd: displayCwd, root: scenario.root, columns };
  const repoName = basename(scenario.root) || scenario.root;
  const print = (code: number, fields: object): string => json({ schema: 1, honor: pkg.version, command, exitCode: code, ...fields });
  if (command === 'check') {
    const rc = loadRc(io.fs, scenario.root, specs.map((s) => s.id), LAYOUTS);
    const chosen = flagged ?? (rc.tools ? specs.filter((s) => rc.tools!.includes(s.id)) : specs);
    const found = check(io, chosen, { root: scenario.root, scope: scenario.scope, ...(values.cwd !== undefined && { launchDir: scenario.launchDir }) });
    // HN902 is info, so it never changes the exit code.
    const versions = values['detect-versions'] ? versionDiagnostics(io, chosen) : [];
    const { kept, ignored, unused } = applyIgnores([...found.diagnostics, ...versions], rc.ignore);
    // An entry can be for a tool or a folder that was left out this time.
    const whole = values.tool === undefined && values.cwd === undefined;
    // A broken ~/.honorrc.json only changes the layout, so it is a note and never stops the check.
    const isCi = io.env.CI !== undefined && !['', '0', 'false'].includes(io.env.CI);
    const skipOwn = io.home === null || format !== 'text' || scenario.scope === 'repo' || isCi || io.home === scenario.root || layout !== null;
    const own = skipOwn ? { layout: null, note: null } : tryLoadOwnLayout(io.fs, io.home!, LAYOUTS);
    const result = { ...found, diagnostics: kept, notes: [...(whole ? [...found.notes, ...unused] : found.notes), ...(own.note === null ? [] : [own.note])] };
    const summary = summarise(kept, ignored);
    const code = summary.errors > 0 || (values['fail-on-dropped'] && kept.some((d) => d.loss)) ? EXIT.errors : values.strict && summary.warnings > 0 ? EXIT.warnings : EXIT.ok;
    const { launchDirs, diagnostics, notes } = result;
    const absolute = ({ spec }: { spec: ToolSpec }, path: string) => absolutePath(io, spec, scenario, path);
    const content = (of: { spec: ToolSpec }, path: string): string | null => {
      try {
        return decode(io.fs.readFile(absolute(of, path)));
      } catch {
        return null;
      }
    };
    const shape = layout ?? own.layout ?? rc.layout ?? 'table';
    if (format === 'github') {
      if (io.env.GITHUB_STEP_SUMMARY) io.writeSummary?.(githubStepSummary({ repo: repoName, scope: scenario.scope, tools: chosen.length, diagnostics, notes, ignored }));
      return { code, text: githubAnnotations(diagnostics, notes) };
    }
    if (format === 'sarif') return { code, text: json(sarifJson({ diagnostics, notes, version: pkg.version })) };
    const text = values.json
      ? print(code, { scope: scenario.scope, tools: chosen.map((s) => s.id), launchDirs, summary, diagnostics, notes, ...summaryJson(found.atStart, absolute) })
      : checkText({ ...result, specs: chosen, scope: scenario.scope, ignored, loads: summaryText(found.atStart, absolute, content, style, shape as Layout, columns, values.all === true, viewCtx) }, repoName, style, { all: values.all === true, quiet: values.quiet === true || values['only-errors'] === true }, viewCtx);
    return { code, text };
  }

  if (command === 'budget' && values.worst) {
    const chosen = flagged ?? specs;
    const worst = check(io, chosen, { root: scenario.root, scope: scenario.scope }).launchDirs.map((dir) => ({
      launchDir: dir,
      contexts: chosen.map((spec) => compile(io, spec, { root: scenario.root, launchDir: join(scenario.root, dir), scope: scenario.scope })),
    }));
    return ok(values.json ? print(EXIT.ok, { scope: scenario.scope, budgets: budgetWorstJson(worst) }) : budgetWorstText(worst, repoName, style, viewCtx));
  }
  const results = (flagged ?? specs).map((spec) => ({ spec, result: compile(io, spec, scenario) }));
  if (command === 'budget') {
    const contexts = results.map((r) => r.result);
    return ok(values.json ? print(EXIT.ok, { scenario: contexts[0]!.scenario, budgets: budgetJson(contexts) }) : budgetText(contexts, repoName, style, viewCtx));
  }
  if (pair) {
    const [a, b] = [results[0]!, results[1]!];
    const rows = diff(a, b, ({ spec }, path) => absolutePath(io, spec, scenario, path));
    return ok(values.json ? print(EXIT.ok, { scenario: a.result.scenario, ...diffJson(rows, pair.map((s) => s.id), values['only-diff'] === true) }) : diffText(rows, a, b, repoName, style, { onlyDiff: values['only-diff'] === true }, viewCtx));
  }
  if (query === null) {
    return ok(values.json ? print(EXIT.ok, { contexts: results.map((r) => r.result) }) : compileText(results, repoName, style, viewCtx));
  }
  const found = why(io, scenario, results, query);
  const code = found.matches.length > 0 ? EXIT.ok : EXIT.noMatch;
  return { code, text: values.json ? print(code, whyJson(found, results)) : whyText(found, query, results, repoName, style, viewCtx) };
}

function parse(argv: string[]) {
  const text = { type: 'string' } as const;
  const flag = { type: 'boolean' } as const;
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: { check: flag, all: flag, quiet: flag, 'only-errors': flag, 'only-diff': flag, worst: flag, explain: text, 'detect-versions': flag, tool: { ...text, multiple: true }, diff: text, find: text, list: flag, budget: flag, cwd: text, root: text, scope: text, color: text, layout: text, json: flag, format: text, ascii: flag, strict: flag, 'fail-on-dropped': flag, version: flag, help: { ...flag, short: 'h' } },
    });
  } catch (error) {
    throw usage((error as Error).message);
  }
}

function oneOf<T extends string>(flag: string, value: string, allowed: T[]): T {
  const match = allowed.find((a) => a === value);
  if (match === undefined) throw usage(`${flag} must be ${allowed.join(', ')}; got ${value}`);
  return match;
}

function chooseTools(list: string): ToolSpec[] {
  const ids = new Set(list.split(',').map((id) => id.trim()).filter(Boolean));
  if (ids.size === 0) throw usage('--tool needs at least one tool');
  if (ids.has('all')) return specs;
  for (const id of ids) {
    if (specs.some((s) => s.id === id)) continue;
    const available = specs.map((s) => s.id).join(', ');
    throw usage(`unknown tool ${id}; available: ${available}`);
  }
  return specs.filter((s) => ids.has(s.id));
}

/** In the order given, so the first one is the left column. */
function choosePair(list: string): ToolSpec[] {
  const ids = list.split(',').map((id) => id.trim());
  if (ids.length !== 2 || ids[0] === ids[1] || ids.includes('all')) throw usage('--diff needs two different tools, such as --diff claude,codex');
  return ids.flatMap((id) => chooseTools(id));
}

/** Terminals that would show other symbols as question marks. Piped output is always UTF-8. */
export function needsAscii({ tty, env, platform }: Io): boolean {
  if (!tty) return false;
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG;
  return env.TERM === 'dumb' || (platform !== 'win32' && locale !== undefined && locale !== '' && !/utf-?8/i.test(locale));
}

function findScenario(io: Io, given: { root?: string; cwd?: string; scope?: string | undefined; target?: string | undefined }): Scenario {
  const slash = (path: string) => (io.platform === 'win32' ? path.replaceAll('\\', '/') : path);
  const here = slash(io.cwd);
  const directory = (path: string): string => {
    const at = join(here, slash(path));
    const kind = io.fs.stat(at);
    if (kind === null) throw new Failure(EXIT.noInput, `${path} does not exist`);
    if (kind !== 'dir') throw new Failure(EXIT.noInput, `${path} is not a directory`);
    return io.fs.realpath(at);
  };

  const cwd = given.cwd === undefined ? undefined : directory(given.cwd);
  const from = cwd ?? directory('.');
  const gitRoot = given.root === undefined ? ancestors(from).find((dir) => io.fs.stat(join(dir, '.git')) !== null) : undefined;
  const root = given.root === undefined ? (gitRoot ?? from) : directory(given.root);
  if (given.root === undefined && gitRoot === undefined) {
    const sameDir = (a: string, b: string) => (io.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
    const homeDir = io.home ? (() => { try { return io.fs.realpath(slash(io.home)); } catch { return slash(io.home); } })() : null;
    if (homeDir !== null && sameDir(root, homeDir)) {
      throw usage('refusing to scan your home directory without a .git folder; run honor inside a project or pass --root <dir>');
    }
    if (parent(root) === null) {
      throw usage('refusing to scan the filesystem root without a .git folder; run honor inside a project or pass --root <dir>');
    }
  }
  const launchDir = cwd ?? root;
  if (isOutside(relative(root, launchDir))) throw usage('--cwd must be inside the repo root');

  const ci = io.env.CI !== undefined && !['', '0', 'false'].includes(io.env.CI);
  const scope = oneOf('--scope', given.scope ?? (ci ? 'repo' : 'all'), ['repo', 'all']);
  const scenario: Scenario = { root, launchDir, scope };

  if (given.target !== undefined) {
    const at = join(here, slash(given.target));
    if (io.fs.stat(at) === null) throw new Failure(EXIT.noInput, `${given.target} does not exist`);
    // Resolve the folder but not the file, which may be a link to somewhere else.
    const folder = parent(at);
    scenario.target = folder === null || io.fs.stat(at) === 'dir' ? io.fs.realpath(at) : join(io.fs.realpath(folder), basename(at));
    if (isOutside(relative(root, scenario.target))) throw usage(`${given.target} is outside the repo root`);
  }
  return scenario;
}

function formatOf(argv: string[]): 'text' | 'json' | 'github' | 'sarif' {
  const at = argv.findIndex((a) => a === '--format' || a.startsWith('--format='));
  const given = at < 0 ? undefined : argv[at]!.includes('=') ? argv[at]!.slice(9) : argv[at + 1];
  if (given === 'json' || given === 'github' || given === 'sarif') return given;
  return given === undefined && argv.includes('--json') ? 'json' : 'text';
}
