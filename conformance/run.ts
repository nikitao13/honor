import { execFile } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { nodeFs, toSlash } from '../src/cli/node-fs.ts';
import { absolutePath, compile } from '../src/core/compile.ts';
import type { CompiledContext, ContextUnit, Environment, ReadOnlyFs, Scenario, ToolSpec } from '../src/core/types.ts';
import { onDisk } from '../test/disk.ts';
import { type Case, casesFor, expand, inMemory } from '../test/harness.ts';
import { options } from './options.ts';

export const exec = promisify(execFile);

export interface Bench {
  /** Scratch directory holding everything, in the platform's own spelling. */
  base: string;
  repo: string;
  home: string;
  cwd: string;
  target: string | null;
  /** The fixture's own variables plus the few a program needs to start. Nothing else is passed on. */
  env: Record<string, string>;
}

/** Text of a loaded file as honor says the model sees it. */
export type Loaded = { path: string; text: string; unit: ContextUnit };

export interface Tool {
  spec: ToolSpec;
  /** For a second program that reads files by the same spec: its name and the version honor was compared with. */
  other?: { name: string; verified: string };
  /** The installed program, which `--program` replaces. Null when the tool is not run as a program. */
  installed: string | null;
  version(program: string): Promise<string>;
  /** What the real tool sent, in a form that `expected` can match. */
  actual(bench: Bench, program: string): Promise<string>;
  expected(loaded: Loaded[], result: CompiledContext, bench: Bench): string;
  parallel: number;
}

const PASS_ON = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'ProgramData', 'ComSpec', 'PATHEXT'];

/** Hides everything outside the scratch directory, such as the real home folder above it. */
function only(base: string): ReadOnlyFs {
  const inside = (path: string): boolean => path === base || path.startsWith(`${base}/`);
  return { ...nodeFs, stat: (path) => (inside(path) ? nodeFs.stat(path) : null) };
}

async function check(tool: Tool, program: string, c: Case): Promise<string | null> {
  const { base, repo, home } = onDisk(c);
  try {
    const cwd = join(repo, c.cwd ?? '');
    const inherited = Object.fromEntries(PASS_ON.flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
    const own = Object.fromEntries(Object.entries(c.env ?? {}).map(([k, v]) => [k, expand(v, repo, home)]));
    const env = { ...inherited, HOME: home, USERPROFILE: home, ...own };

    const environment: Environment = { fs: only(toSlash(base)), home: toSlash(home), env: own, platform: process.platform as Environment['platform'] };
    const root = toSlash(repo);
    const scenario: Scenario = { root, launchDir: toSlash(cwd), scope: 'all' };
    if (c.target) scenario.target = `${root}/${c.target}`;
    const result = compile(environment, tool.spec, scenario);
    const memory = inMemory(c, environment.platform);
    if (JSON.stringify(compile(memory.env, tool.spec, memory.scenario)) !== JSON.stringify(result)) return 'disk and in-memory results differ';

    const loaded = result.units.filter((u) => u.order !== null).map((unit) => {
      const path = absolutePath(environment, tool.spec, scenario, unit.path);
      const bytes = nodeFs.readFile(path);
      const kept = unit.segments.filter((s) => s.fate === 'loaded').map((s) => bytes.subarray(s.start, s.end));
      return { path, unit, text: new TextDecoder('utf-8', { ignoreBOM: true }).decode(Buffer.concat(kept)) };
    });
    const bench: Bench = { base, repo, home, cwd, target: c.target ? join(repo, c.target) : null, env };
    const expected = tool.expected(loaded, result, bench);
    const actual = await tool.actual(bench, program);
    if (expected === actual) return null;
    let at = 0;
    while (expected[at] === actual[at]) at++;
    const near = (s: string) => JSON.stringify(s.slice(Math.max(0, at - 60), at + 80));
    return `first difference at ${at} (honor ${expected.length}, real ${actual.length} characters)\n    honor ${near(expected)}\n    real  ${near(actual)}`;
  } finally {
    rmSync(base, { recursive: true, force: true, maxRetries: 5 });
  }
}

/**
 * Runs every fixture through the real tool and through honor. `--program <path>` picks another copy of the
 * tool, such as the one inside a desktop app. Other arguments choose fixtures by name.
 */
export async function conform(tool: Tool): Promise<void> {
  const { program, only: wanted } = options(process.argv.slice(2), tool.installed);
  const cases = casesFor[tool.spec.id]!.filter(([name]) => wanted.length === 0 || wanted.some((w) => name.includes(w)));
  const { name, verified } = tool.other ?? { name: tool.spec.name, verified: tool.spec.verified.version };
  console.log(`${name} ${await tool.version(program)}; spec verified against ${verified}`);
  if (program !== (tool.installed ?? '')) console.log(`program: ${program}`);
  const queue = [...cases];
  const lines = new Map<string, string>();
  await Promise.all(Array.from({ length: tool.parallel }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, c] = next;
      if (c.offline) {
        lines.set(name, 'skipped');
        continue;
      }
      try {
        const problem = await check(tool, program, c);
        lines.set(name, problem ? `DIFFERS  ${problem}\n   ` : 'same');
      } catch (error) {
        const { stderr, message } = error as { stderr?: string; message?: string };
        lines.set(name, `FAILED   ${String(stderr || message || error).trim().slice(0, 400)}\n   `);
      }
    }
  }));
  for (const [name] of cases) console.log(`${lines.get(name)!.padEnd(8)} ${name}`);
  const values = [...lines.values()];
  const same = values.filter((l) => l === 'same').length;
  const skipped = values.filter((l) => l === 'skipped').length;
  console.log(`${same} same, ${values.length - same - skipped} different or failed, ${skipped} skipped (cannot be reproduced with the real tool)`);
  process.exitCode = same + skipped === values.length ? 0 : 1;
}
