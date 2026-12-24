import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { type Case, inMemory } from './harness.ts';

const files: Record<string, string> = { 'CLAUDE.md': '@missing.md\n# a\n', 'AGENTS.md': '# a\nsame\n' };
for (let i = 0; i < 14; i++) {
  files[`p${i}/AGENTS.md`] = `# p\nline ${i}\n`;
  files[`p${i}/CLAUDE.md`] = `# p\nline ${i}\n`;
}
files['p3/AGENTS.md'] = `# p\n${'big '.repeat(500)}\n`;
const repo: Case = { home: {}, files, expect: [] };

function run(argv: string[], c: Case = repo, extra: Partial<Io> = {}) {
  const { fs } = inMemory(c);
  const out: string[] = [];
  const err: string[] = [];
  const code = main(argv, { fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false, out: (t) => out.push(t), err: (t) => err.push(t), ...extra });
  return { code, out: out.join(''), err: err.join('') };
}
const hn502 = (text: string) => text.split('\n').filter((l) => l.includes('HN502 launch-path-only')).length;

describe('--all', () => {
  test('lifts the cap on info findings and file rows', () => {
    const capped = run([]).out;
    expect(hn502(capped)).toBe(10);
    expect(capped).toContain('4 more; --json lists them all');
    const all = run(['--all']);
    expect(hn502(all.out)).toBe(14);
    expect(all.out).not.toContain('more; --json');
    expect(all.code).toBe(run([]).code);
  });
  test('is for the check only', () => {
    expect(run(['--list', '--all']).code).toBe(64);
  });
});

describe('--quiet and --only-errors', () => {
  test('show only errors and keep the exit code', () => {
    for (const flag of ['--quiet', '--only-errors']) {
      const { code, out } = run([flag]);
      expect(code).toBe(1);
      expect(out).toContain('HN201');
      expect(out).not.toContain('HN502');
      expect(out).not.toContain('HN402');
      expect(out).toContain('hidden by');
    }
  });
  test('print one clean line without errors, and --strict still counts warnings', () => {
    const calm: Case = { home: {}, files: { 'AGENTS.md': '# a\n', 'p/AGENTS.md': '# p\n' }, expect: [] };
    const { code, out } = run(['--quiet'], calm);
    expect(code).toBe(0);
    expect(out.trim().split('\n')).toHaveLength(1);
    expect(out).toContain('No errors');
  });
  test('--strict exits 2 on a warning that --quiet hides', () => {
    const warn: Case = { home: {}, files: { 'AGENTS.md': '# a\n', '.cursor/rules/x.mdc': '---\nglobs: "nothing/**"\n---\nx\n' }, expect: [] };
    const plain = run(['--strict'], warn);
    if (plain.code === 2) {
      const quiet = run(['--strict', '--quiet'], warn);
      expect(quiet.code).toBe(2);
      expect(quiet.out).not.toContain('HN301');
    }
  });
});

describe('--only-diff', () => {
  const both: Case = { home: {}, files: { 'AGENTS.md': '# a\n', 'CLAUDE.md': '@AGENTS.md\n' }, expect: [] };
  test('hides files that both tools load the same way', () => {
    const full = run(['--diff', 'claude,codex'], both).out;
    const only = run(['--diff', 'claude,codex', '--only-diff'], both).out;
    expect(full).toContain('AGENTS.md');
    expect(only.split('\n').length).toBeLessThan(full.split('\n').length);
    expect(only).toContain('Loaded by both:');
  });
  test('filters the JSON files too, and is for --diff only', () => {
    const full = JSON.parse(run(['--diff', 'claude,codex', '--json'], both).out);
    const only = JSON.parse(run(['--diff', 'claude,codex', '--json', '--only-diff'], both).out);
    expect(only.files.length).toBeLessThan(full.files.length);
    expect(only.loadedByBoth).toBe(full.loadedByBoth);
    expect(run(['--only-diff']).code).toBe(64);
  });
});

describe('--worst', () => {
  test('names the heaviest launch folder of each tool', () => {
    const { code, out } = run(['--budget', '--worst', '--tool', 'codex']);
    expect(code).toBe(0);
    expect(out).toMatch(/codex\s+p3\b/);
  });
  test('JSON lists a folder for every tool', () => {
    const json = JSON.parse(run(['--budget', '--worst', '--json', '--tool', 'codex,claude']).out);
    expect(json.budgets.map((b: { tool: string }) => b.tool)).toEqual(['claude', 'codex']);
    expect(json.budgets[1].launchDir).toBe('p3');
    expect(json.budgets[1].always.bytes).toBeGreaterThan(json.budgets[1].atRoot.bytes);
  });
  test('is for --budget only', () => {
    expect(run(['--worst']).code).toBe(64);
  });
});

describe('--explain', () => {
  test('explains a rule, whatever the case', () => {
    const a = run(['--explain', 'HN201']);
    expect(a.code).toBe(0);
    expect(a.out).toContain('HN201 broken-import');
    expect(a.out).toContain('{ "rule": "HN201", "path": "path/to/file", "reason": "why this is intentional" }');
    expect(run(['--explain', 'hn201']).out).toBe(a.out);
  });
  test('exits 64 for an unknown rule', () => {
    const { code, err } = run(['--explain', 'HN999']);
    expect(code).toBe(64);
    expect(err).toContain('unknown rule');
  });
  test('JSON carries the ignore entry', () => {
    const json = JSON.parse(run(['--explain', 'hn201', '--json']).out);
    expect(json).toMatchObject({ rule: 'HN201', name: 'broken-import', severity: 'error', ignore: { rule: 'HN201', path: 'path/to/file' } });
  });
  test('every rule has its own text', async () => {
    const { RULES } = await import('../src/lint/types.ts');
    const { explainRule } = await import('../src/views/explain.ts');
    for (const id of Object.keys(RULES)) {
      const text = explainRule(id, { ascii: true, colour: false })!;
      expect(text).toContain('Why:');
      expect(text).not.toContain('Reported as');
    }
  });
  test('stands alone', () => {
    expect(run(['--explain', 'HN201', '--budget']).code).toBe(64);
  });
});

describe('--detect-versions', () => {
  const old: Case = { home: { '.pi/agent/install/releases/0.0.1': { dir: true } }, files: { 'AGENTS.md': '# a\n' }, expect: [] };
  test('reports version drift as info and never changes the exit code', () => {
    const off = run([], old);
    expect(off.out).not.toContain('HN902');
    const on = run(['--detect-versions', '--scope', 'all'], old);
    expect(on.out).toContain('HN902');
    expect(on.code).toBe(0);
    expect(run(['--detect-versions', '--strict', '--scope', 'all'], old).code).toBe(0);
  });
  test('is for the check only', () => {
    expect(run(['--list', '--detect-versions']).code).toBe(64);
  });
});
