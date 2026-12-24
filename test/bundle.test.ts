import { spawnSync } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';
import { expect, test } from 'vitest';
import { options } from '../scripts/esbuild.mjs';
import { thirdParty } from '../scripts/licences.mjs';
import { onDisk } from './disk.ts';

const built = await build({ ...options, write: false, metafile: true });
const code = built.outputFiles![0]!.text;

test('the shipped file can only read files', () => {
  const imports = Object.values(built.metafile!.outputs).flatMap((o) => o.imports.map((i) => i.path));
  expect([...new Set(imports)].sort()).toEqual(['node:fs', 'node:os', 'node:util']);

  const names = [...code.matchAll(/import\s*\{([^}]*)\}\s*from\s*["']node:fs["']/g)].flatMap((m) => m[1]!.split(',').map((n) => n.trim()));
  expect(names.sort()).toEqual(['readFileSync', 'readdirSync', 'realpathSync', 'statSync']);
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
    const good = run('compile', '--tool', 'codex', '--json');
    expect(good.stderr).toBe('');
    expect(good.status).toBe(0);
    expect(JSON.parse(good.stdout).contexts[0].units.map((u: { path: string }) => u.path)).toEqual(['~/.codex/AGENTS.md', 'AGENTS.md']);
    expect(run('compile', 'missing').status).toBe(66);
    expect(run('nope').status).toBe(64);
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
