import { parseArgs } from 'node:util';
import pkg from '../../package.json' with { type: 'json' };
import { compile } from '../core/compile.ts';
import { ancestors, basename, isOutside, join, parent, relative } from '../core/paths.ts';
import type { Environment, Scenario, ToolSpec } from '../core/types.ts';
import { specs } from '../specs/index.ts';
import { compileText } from '../views/compile.ts';

export interface Io extends Environment {
  cwd: string;
  /** Whether output goes to a terminal. */
  tty: boolean;
  out(text: string): void;
  err(text: string): void;
}

const EXIT = { ok: 0, usage: 64, noInput: 66, internal: 70 } as const;

class Failure extends Error {
  readonly code: number;
  constructor(code: number, message: string) {
    super(message);
    this.code = code;
  }
}
const usage = (message: string): Failure => new Failure(EXIT.usage, message);

const PLANNED_TOOLS = ['claude', 'cursor', 'opencode', 'pi'];
const PLANNED_COMMANDS = ['check', 'why', 'budget'];

const HELP = `honor shows which agent instructions each coding tool really loads.

Usage
  honor compile [target] [options]

  target             a file or folder being worked on

Options
  --tool <list>      tools to show: ${specs.map((s) => s.id).join(', ')} (default: all)
  --cwd <dir>        folder the agent is started in (default: repo root)
  --root <dir>       repo root (default: nearest folder with .git)
  --scope repo|all   repo ignores home files and anything above the repo
                     (default: all, or repo when CI is set)
  --json             print JSON
  --color auto|always|never
  --ascii            use plain ASCII symbols
  --version, --help

Exit codes: 0 ok, 64 bad arguments, 66 path not found, 70 internal error
`;

export function main(argv: string[], io: Io): number {
  try {
    io.out(run(argv, io));
    return EXIT.ok;
  } catch (error) {
    const code = error instanceof Failure ? error.code : EXIT.internal;
    const message = error instanceof Error ? error.message : String(error);
    if (argv.includes('--json')) io.out(json({ schema: 1, exitCode: code, error: message }));
    else io.err(`honor: ${code === EXIT.internal ? 'internal error: ' : ''}${message}\n`);
    return code;
  }
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

function run(argv: string[], io: Io): string {
  const { values, positionals } = parse(argv);
  if (values.version) return `${pkg.version}\n`;
  if (values.help) return HELP;

  const [command, target, ...rest] = positionals;
  if (command === undefined) throw usage('no command given; try honor compile, or honor --help');
  if (PLANNED_COMMANDS.includes(command)) throw usage(`${command} is not available yet; this version has compile`);
  if (command !== 'compile') throw usage(`unknown command ${command}; try honor --help`);
  if (rest.length > 0) throw usage('compile takes at most one target');

  const colour = oneOf('--color', values.color ?? 'auto', ['auto', 'always', 'never']);
  const tools = chooseTools(values.tool ?? 'all');
  const scenario = findScenario(io, { ...values, target });
  const results = tools.map((spec) => ({ spec, result: compile(io, spec, scenario) }));

  if (values.json) {
    return json({ schema: 1, honor: pkg.version, command, exitCode: EXIT.ok, contexts: results.map((r) => r.result) });
  }
  const auto = io.tty && !io.env.NO_COLOR && io.env.TERM !== 'dumb';
  return compileText(results, basename(scenario.root) || scenario.root, {
    ascii: values.ascii ?? false,
    colour: colour === 'always' || (colour === 'auto' && auto),
  });
}

function parse(argv: string[]) {
  const text = { type: 'string' } as const;
  const flag = { type: 'boolean' } as const;
  try {
    return parseArgs({
      args: argv,
      allowPositionals: true,
      options: { tool: text, cwd: text, root: text, scope: text, color: text, json: flag, ascii: flag, version: flag, help: { ...flag, short: 'h' } },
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

function findScenario(io: Io, given: { root?: string; cwd?: string; scope?: string; target?: string | undefined }): Scenario {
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
