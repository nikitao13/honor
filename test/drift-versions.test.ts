import { describe, expect, test } from 'vitest';
import { buildVerifiedRecord, mergeVerified, parseRun, compareRuns } from '../conformance/drift-core.ts';
import { detectInstalledVersions, versionDiagnostics } from '../src/lint/versions.ts';
import type { Environment, ToolSpec } from '../src/core/types.ts';

const run = (rows: string[]) => parseRun(['T 1.0.0; spec verified against 1.0.0', ...rows, '1 same, 0 different or failed, 0 skipped'].join('\n'));

describe('verified record', () => {
  const before = run(['same     a', 'same     b']);
  const after = run(['same     a', 'DIFFERS  x', '    b']);
  const drift = compareRuns(before, after);
  const base = { tool: 'claude', name: 'Claude Code', verifiedVersion: '1.0.0', checkedVersion: '1.1.0', date: '2026-01-01', os: 'linux', before, after };

  test('builds a drift record', () => {
    const r = buildVerifiedRecord({ ...base, drift });
    expect(r.status).toBe('drift');
    expect(r.fixtures).toEqual({ total: 2, same: 1, sharedDiff: 0, changed: 1 });
    expect(r.quirks).toEqual([{ name: 'b', was: 'same', now: 'DIFFERS' }]);
  });
  test('ok when nothing changed; merge keeps other tools', () => {
    const ok = buildVerifiedRecord({ ...base, after: before, drift: compareRuns(before, before) });
    expect(ok.status).toBe('ok');
    const first = mergeVerified(null, ok);
    const second = mergeVerified(first, { ...ok, tool: 'codex', date: '2026-02-02' });
    expect(second.schema).toBe(1);
    expect(second.updated).toBe('2026-02-02');
    expect(Object.keys(second.tools)).toEqual(['claude', 'codex']);
  });
});

function fakeEnv(files: Record<string, string>, platform: string, path: string, home: string | null = '/home/u'): Environment {
  const dirs = new Set<string>();
  for (const f of Object.keys(files)) {
    const parts = f.split('/');
    for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/'));
  }
  return {
    home, platform: platform as Environment['platform'], env: { PATH: path },
    fs: {
      stat: (p) => (p in files ? 'file' : dirs.has(p) ? 'dir' : null),
      readFile: (p) => {
        if (!(p in files)) throw new Error('ENOENT');
        return new TextEncoder().encode(files[p]);
      },
      realpath: (p) => p,
      readdir: (p) => {
        if (!dirs.has(p)) throw new Error('ENOENT');
        const names = new Map<string, 'file' | 'dir'>();
        for (const f of [...Object.keys(files), ...dirs]) {
          if (f.startsWith(`${p}/`)) {
            const rest = f.slice(p.length + 1).split('/');
            names.set(rest[0]!, rest.length > 1 || dirs.has(f) ? 'dir' : 'file');
          }
        }
        return [...names].map(([name, kind]) => ({ name, kind }));
      },
    },
  };
}

const spec = (id: string, version: string): ToolSpec => ({ id, name: `Tool ${id}`, verified: { version } }) as unknown as ToolSpec;
const pkg = (name: string, version: string) => JSON.stringify({ name, version });

describe('detectInstalledVersions', () => {
  test('posix: lib/node_modules next to bin', () => {
    const env = fakeEnv({ '/usr/local/lib/node_modules/@openai/codex/package.json': pkg('@openai/codex', '0.5.0') }, 'linux', '/nope:/usr/local/bin');
    expect(detectInstalledVersions(env, [spec('codex', '0.4.0')]).get('codex')).toBe('0.5.0');
  });
  test('win32: node_modules inside the PATH dir', () => {
    const env = fakeEnv({ 'C:/npm/node_modules/@anthropic-ai/claude-code/package.json': pkg('@anthropic-ai/claude-code', '2.0.1') }, 'win32', 'C:\\bin;C:\\npm');
    expect(detectInstalledVersions(env, [spec('claude', '2.0.0')]).get('claude')).toBe('2.0.1');
  });
  test('pi: highest release folder', () => {
    const env = fakeEnv({ '/home/u/.pi/agent/install/releases/0.9.0/x': '', '/home/u/.pi/agent/install/releases/0.10.0/x': '', '/home/u/.pi/agent/install/releases/junk/x': '' }, 'linux', '');
    expect(detectInstalledVersions(env, [spec('pi', '0.9.0')]).get('pi')).toBe('0.10.0');
  });
  test('bad json and missing dirs are skipped', () => {
    const env = fakeEnv({ '/a/node_modules/@openai/codex/package.json': '{oops' }, 'linux', '/a:/missing');
    expect(detectInstalledVersions(env, [spec('codex', '1.0.0'), spec('pi', '1.0.0')]).size).toBe(0);
  });
});

describe('versionDiagnostics', () => {
  const files = { '/u/lib/node_modules/@openai/codex/package.json': pkg('@openai/codex', '0.5.0') };
  const env = fakeEnv(files, 'linux', '/u/bin');
  test('emits HN902 on drift', () => {
    const d = versionDiagnostics(env, [spec('codex', '0.4.0')]);
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ rule: 'HN902', severity: 'info', loss: false, tools: ['codex'], line: null });
  });
  test('silent when matching or confirmed', () => {
    expect(versionDiagnostics(env, [spec('codex', '0.5.0')])).toEqual([]);
    expect(versionDiagnostics(env, [spec('codex', '0.4.0')], { codex: ['0.5.0'] })).toEqual([]);
  });
});
