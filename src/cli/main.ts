import { parseArgs } from 'node:util';
import pkg from '../../package.json' with { type: 'json' };
import { absolutePath, compile } from '../core/compile.ts';
import { ancestors, basename, isOutside, join, parent, relative } from '../core/paths.ts';
import type { Environment, Scenario, ToolSpec } from '../core/types.ts';
import { why } from '../core/why.ts';
import { check } from '../lint/check.ts';
import { applyIgnores, loadRc, RcError } from '../lint/config.ts';
import { specs } from '../specs/index.ts';
import { budgetJson, budgetText } from '../views/budget.ts';
import { checkText, summarise } from '../views/check.ts';
import { compileText } from '../views/compile.ts';
import { diff, diffJson, diffText } from '../views/diff.ts';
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

const PLANNED_TOOLS = ['cursor'];
const COMMANDS = ['compile', 'why', 'check', 'budget'];

/** Flags that only one command understands. */
const OWN_FLAGS: Record<string, string> = { strict: 'check', 'fail-on-dropped': 'check', diff: 'compile' };

const HELP = `honor shows which agent instructions each coding tool really loads.

Usage
  honor compile [target] [options]      list what each tool loads, and why the rest is left out
  honor compile [target] --diff a,b     compare which files two tools load
  honor budget [options]                how much each tool always loads
  honor why <text> [target] [options]   find a rule and see which tools get it
  honor check [options]                 look for instructions that are lost, from every folder that has some

  target             a file or folder being worked on

Options
  --tool <list>      tools to show: ${specs.map((s) => s.id).join(', ')} (default: all)
  --cwd <dir>        folder the agent is started in (default: repo root)
  --root <dir>       repo root (default: nearest folder with .git)
  --scope repo|all   repo ignores home files and anything above the repo
                     (default: repo for check; otherwise all, or repo when CI is set)
  --strict           check: exit 2 when there are warnings
  --fail-on-dropped  check: exit 1 on any loss, even one reported as a warning
  --json             print JSON
  --color auto|always|never
  --ascii            use plain ASCII symbols
  --version, --help

Exit codes: 0 ok, 1 check found errors, 2 check --strict found warnings, 3 why found no match,
  64 bad arguments, 66 path not found or unusable, 70 internal error
`;

export function main(argv: string[], io: Io): number {
  try {
    const { text, code } = run(argv, io);
    io.out(io.tty && io.columns && !argv.includes('--json') ? wrap(text, io.columns) : text);
    return code;
  } catch (error) {
    const code = error instanceof Failure ? error.code : error instanceof RcError ? EXIT.noInput : EXIT.internal;
    const message = error instanceof Error ? error.message : String(error);
    if (argv.includes('--json')) io.out(json({ schema: 1, exitCode: code, error: message }));
    else io.err(`honor: ${code === EXIT.internal ? 'internal error: ' : ''}${message}\n`);
    return code;
  }
}

const ok = (text: string) => ({ text, code: EXIT.ok });
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function run(argv: string[], io: Io): { text: string; code: number } {
  const { values, positionals } = parse(argv);
  if (values.version) return ok(`${pkg.version}\n`);
  if (values.help) return ok(HELP);

  const [command, ...given] = positionals;
  if (command === undefined) throw usage('no command given; try honor compile, or honor --help');
  if (!COMMANDS.includes(command)) throw usage(`unknown command ${command}; try honor --help`);
  for (const [flag, owner] of Object.entries(OWN_FLAGS)) {
    if (flag in values && owner !== command) throw usage(`--${flag} belongs to honor ${owner}`);
  }
  const query = command === 'why' ? (given.shift() ?? '') : null;
  if (query !== null && (query.trim() === '' || /[\r\n]/.test(query))) throw usage('why needs the text to look for, on one line');
  const [target, ...rest] = given;
  if (command === 'check' && target !== undefined) throw usage('check takes no target; it looks at every folder with instruction files');
  if (rest.length > 0) throw usage(`${command} takes at most one target${query === null ? '' : '; put quotes around the text to look for'}`);

  const colour = oneOf('--color', values.color ?? 'auto', ['auto', 'always', 'never']);
  if (command === 'budget' && target !== undefined) throw usage('budget takes no target');
  if (values.diff !== undefined && values.tool !== undefined) throw usage('--diff names its own two tools, so leave out --tool');
  const pair = values.diff === undefined ? null : choosePair(values.diff);
  const flagged = pair ?? (values.tool === undefined ? null : chooseTools(values.tool));
  const scenario = findScenario(io, { ...values, target, scope: values.scope ?? (command === 'check' ? 'repo' : undefined) });
  const auto = io.tty && !io.env.NO_COLOR && io.env.TERM !== 'dumb';
  const style = { ascii: values.ascii ?? needsAscii(io), colour: colour === 'always' || (colour === 'auto' && auto) };
  const repoName = basename(scenario.root) || scenario.root;
  const print = (code: number, fields: object): string => json({ schema: 1, honor: pkg.version, command, exitCode: code, ...fields });
  if (command === 'check') {
    const rc = loadRc(io.fs, scenario.root, specs.map((s) => s.id));
    const chosen = flagged ?? (rc.tools ? specs.filter((s) => rc.tools!.includes(s.id)) : specs);
    const found = check(io, chosen, { root: scenario.root, scope: scenario.scope, ...(values.cwd !== undefined && { launchDir: scenario.launchDir }) });
    const { kept, ignored, unused } = applyIgnores(found.diagnostics, rc.ignore);
    const result = { ...found, diagnostics: kept, notes: [...found.notes, ...unused] };
    const summary = summarise(kept, ignored);
    const code = summary.errors > 0 || (values['fail-on-dropped'] && kept.some((d) => d.loss)) ? EXIT.errors : values.strict && summary.warnings > 0 ? EXIT.warnings : EXIT.ok;
    const { launchDirs, diagnostics, notes } = result;
    const text = values.json
      ? print(code, { scope: scenario.scope, tools: chosen.map((s) => s.id), launchDirs, summary, diagnostics, notes })
      : checkText({ ...result, specs: chosen, scope: scenario.scope, ignored }, repoName, style);
    return { code, text };
  }

  const results = (flagged ?? specs).map((spec) => ({ spec, result: compile(io, spec, scenario) }));
  if (command === 'budget') {
    const contexts = results.map((r) => r.result);
    return ok(values.json ? print(EXIT.ok, { scenario: contexts[0]!.scenario, budgets: budgetJson(contexts) }) : budgetText(contexts, repoName, style));
  }
  if (pair) {
    const [a, b] = [results[0]!, results[1]!];
    const rows = diff(a, b, ({ spec }, path) => absolutePath(io, spec, scenario, path));
    return ok(values.json ? print(EXIT.ok, { scenario: a.result.scenario, ...diffJson(rows, pair.map((s) => s.id)) }) : diffText(rows, a, b, repoName, style));
  }
  if (query === null) {
    return ok(values.json ? print(EXIT.ok, { contexts: results.map((r) => r.result) }) : compileText(results, repoName, style));
  }
  const found = why(io, scenario, results, query);
  const code = found.matches.length > 0 ? EXIT.ok : EXIT.noMatch;
  return { code, text: values.json ? print(code, whyJson(found, results)) : whyText(found, query, results, repoName, style) };
}

function parse(argv: string[]) {
  const text = { type: 'string' } as const;
  const flag = { type: 'boolean' } as const;
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: { tool: text, diff: text, cwd: text, root: text, scope: text, color: text, json: flag, ascii: flag, strict: flag, 'fail-on-dropped': flag, version: flag, help: { ...flag, short: 'h' } },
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
    throw usage(PLANNED_TOOLS.includes(id) ? `${id} is not supported yet; available: ${available}` : `unknown tool ${id}; available: ${available}`);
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
function needsAscii({ tty, env, platform }: Io): boolean {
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
  const root = given.root === undefined ? (ancestors(from).find((dir) => io.fs.stat(join(dir, '.git')) !== null) ?? from) : directory(given.root);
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
