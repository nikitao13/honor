/**
 * Runs every fixture through the installed Codex CLI and through honor, and compares the instruction
 * text byte for byte. Uses a scratch CODEX_HOME, never the real one. Not part of normal CI.
 */
import { execFile } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { nodeFs, toSlash } from '../src/cli/node-fs.ts';
import { compile } from '../src/core/compile.ts';
import type { CompiledContext, Environment, Scenario } from '../src/core/types.ts';
import { codex } from '../src/specs/codex.ts';
import { onDisk } from '../test/disk.ts';
import { type Case, cases, inMemory } from '../test/harness.ts';

const run = promisify(execFile);
const OPEN = '<INSTRUCTIONS>\n';
const CLOSE = '\n</INSTRUCTIONS>';

/** The text Codex would build from what honor says is loaded. */
function render(result: CompiledContext, env: Environment, absolute: (path: string) => string): string {
  const texts = { user: [] as string[], project: [] as string[] };
  for (const unit of result.units.filter((u) => u.order !== null)) {
    const bytes = env.fs.readFile(absolute(unit.path));
    const kept = unit.segments.filter((s) => s.fate === 'loaded').map((s) => bytes.subarray(s.start, s.end));
    texts[unit.scope === 'user' ? 'user' : 'project'].push(
      new TextDecoder('utf-8', { ignoreBOM: true }).decode(Buffer.concat(kept)),
    );
  }
  return [texts.user, texts.project].filter((t) => t.length > 0).map((t) => t.join('\n\n')).join('\n\n--- project-doc ---\n\n');
}

function instructionsIn(output: string): string {
  const found: string[] = [];
  JSON.parse(output, (_, value) => {
    if (typeof value === 'string' && value.startsWith('# AGENTS.md instructions') && value.includes(OPEN)) {
      found.push(value.slice(value.indexOf(OPEN) + OPEN.length, value.lastIndexOf(CLOSE)));
    }
    return value;
  });
  if (found.length > 1) throw new Error('more than one instruction block');
  return found[0] ?? '';
}

async function check(c: Case): Promise<string | null> {
  const { base, repo, home } = onDisk(c);
  try {
    const CODEX_HOME = join(home, '.codex');
    const cwd = join(repo, c.cwd ?? '');
    const pass = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'ProgramData', 'ComSpec', 'PATHEXT'];
    const env = Object.fromEntries(pass.flatMap((k) => (process.env[k] ? [[k, process.env[k]]] : [])));
    const { stdout } = await run('codex', ['debug', 'prompt-input', 'hi'], {
      cwd, env: { ...env, CODEX_HOME, HOME: home, USERPROFILE: home }, maxBuffer: 1 << 26, timeout: 60_000,
    });
    const actual = instructionsIn(stdout);

    const root = toSlash(repo);
    const environment: Environment = { fs: nodeFs, home: toSlash(home), env: {}, platform: process.platform as Environment['platform'] };
    const scenario: Scenario = { root, launchDir: toSlash(cwd), scope: 'all' };
    if (c.target) scenario.target = `${root}/${c.target}`;
    const result = compile(environment, codex, scenario);
    const memory = inMemory(c, environment.platform);
    if (JSON.stringify(compile(memory.env, codex, memory.scenario)) !== JSON.stringify(result)) return 'disk and in-memory results differ';

    const expected = render(result, environment, (p) => (p.startsWith('~/') ? toSlash(home) + p.slice(1) : `${root}/${p}`));
    if (expected === actual) return null;
    let at = 0;
    while (expected[at] === actual[at]) at++;
    const near = (s: string) => JSON.stringify(s.slice(Math.max(0, at - 20), at + 40));
    return `first difference at ${at} (honor ${expected.length}, codex ${actual.length} characters)\n    honor ${near(expected)}\n    codex ${near(actual)}`;
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

const version = (await run('codex', ['--version'])).stdout.trim();
console.log(`${version}; spec verified against ${codex.verified.version}`);
const queue = [...cases];
const lines = new Map<string, string>();
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, c] = next;
    if (c.offline) {
      lines.set(name, 'skipped  cannot be reproduced with the real CLI');
      continue;
    }
    try {
      const problem = await check(c);
      lines.set(name, problem ? `DIFFERS  ${problem}` : 'same');
    } catch (error) {
      lines.set(name, `FAILED   ${String((error as { stderr?: string }).stderr || error).trim().slice(0, 300)}`);
    }
  }
}));
for (const [name] of cases) console.log(`${lines.get(name)!.padEnd(8)} ${name}`);
const bad = [...lines.values()].filter((l) => l.startsWith('DIFFERS') || l.startsWith('FAILED')).length;
const same = [...lines.values()].filter((l) => l === 'same').length;
console.log(`${same} same, ${bad} different or failed, ${lines.size - same - bad} skipped`);
process.exitCode = bad ? 1 : 0;
