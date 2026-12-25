import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { options } from '../scripts/esbuild.mjs';
import { thirdParty } from '../scripts/licences.mjs';
import { onDisk } from './disk.ts';

const built = await build({ ...options, write: false, metafile: true });
const code = built.outputFiles![0]!.text;

test('the shipped file only reads files, apart from the job summary', () => {
  const imports = Object.values(built.metafile!.outputs).flatMap((o) => o.imports.map((i) => i.path));
  expect([...new Set(imports)].sort()).toEqual(['node:fs', 'node:os', 'node:readline', 'node:util']);

  const names = [...code.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']node:fs["']/g)].flatMap((m) => m[1]!.split(',').map((n) => n.trim()));
  expect(names.sort()).toEqual(['appendFileSync', 'readFileSync', 'readdirSync', 'realpathSync', 'statSync']);
  expect(code.match(/\bappendFileSync\s*\([^,]*/g)).toEqual(['appendFileSync(process.env.GITHUB_STEP_SUMMARY']);
  // No other way to reach the network, a subprocess or another module.
  expect(code).not.toMatch(/\b(fetch|WebSocket|EventSource|XMLHttpRequest|require|eval|getBuiltinModule|binding|dlopen)\s*\(|\bimport\s*\(|new Function|import\s*\*\s*as/);
});

test('the shipped file runs', () => {
  const { base, repo, home } = onDisk({ home: { '.codex/AGENTS.md': 'G\n' }, files: { 'AGENTS.md': 'ROOT\n' }, expect: [] });
  try {
    const file = join(base, 'honor.mjs');
    writeFileSync(file, code);
    const { CODEX_HOME: _, CI: __, ...env } = process.env;
    const run = (...args: string[]) => spawnSync(process.execPath, [file, ...args], { cwd: repo, encoding: 'utf8', env: { ...env, HOME: home, USERPROFILE: home } });
    const good = run('--list', '--tool', 'codex', '--json');
    expect(good.stderr).toBe('');
    expect(good.status).toBe(0);
    expect(JSON.parse(good.stdout).contexts[0].units.map((u: { path: string }) => u.path)).toEqual(['~/.codex/AGENTS.md', 'AGENTS.md']);
    expect(run('--list', 'missing').status).toBe(66);
    expect(run('nope').status).toBe(64);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('the shipped file writes the job summary for --format github', () => {
  const { base, repo, home } = onDisk({ files: { 'AGENTS.md': 'ROOT\n' }, expect: [] });
  try {
    const file = join(base, 'honor.mjs');
    const summary = join(base, 'summary.md');
    writeFileSync(file, code);
    writeFileSync(summary, 'earlier step\n');
    const run = (to: string) => spawnSync(process.execPath, [file, '--format', 'github'], { cwd: repo, encoding: 'utf8', env: { ...process.env, HOME: home, USERPROFILE: home, GITHUB_STEP_SUMMARY: to } });
    expect(run(summary).status).toBe(0);
    expect(readFileSync(summary, 'utf8')).toMatch(/^earlier step\n## honor: /);
    // A summary that cannot be written is reported, and does not change what the check found.
    const failed = run(join(base, 'no-such-folder', 'summary.md'));
    expect(failed.status).toBe(0);
    expect(failed.stderr).toContain('could not write the job summary');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('every bundled library has its licence in the package', () => {
  const text = thirdParty(built.metafile!);
  const names = [...text.matchAll(/^(\S+) \d+\.\d+\.\d+\S* \((\S+)\)$/gm)].map((m) => m[1]);
  expect(names).toEqual(['ignore', 'jsonc-parser', 'marked', 'picomatch', 'smol-toml', 'yaml']);
  expect(text.match(/^.*copyright.*\d{4}|^.*copyright \(c\)/gim)!.length).toBeGreaterThanOrEqual(names.length);
  expect(text).not.toContain('\r');
});

test('a library without a licence file stops the build', () => {
  const metafile = { inputs: {}, outputs: { x: { inputs: { 'node_modules/no-such-library/index.js': { bytesInOutput: 1 } } } } };
  expect(() => thirdParty(metafile as never)).toThrow('no-such-library');
});
