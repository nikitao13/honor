import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import type { Diagnostic } from '../src/lint/types.ts';
import { githubAnnotations, githubStepSummary, sarifJson } from '../src/views/ci.ts';
import { type Case, inMemory } from './harness.ts';

const example: Case = {
  home: { '.codex/AGENTS.md': 'GLOBAL\n' },
  files: { 'AGENTS.md': { fill: 70000 }, 'services/billing/AGENTS.md': { fill: 5200 }, 'other/x': '' },
  expect: [],
};

function run(argv: string[], c: Case = example, extra: Partial<Io> = {}) {
  const { fs } = inMemory(c);
  const out: string[] = [];
  const err: string[] = [];
  const code = main(argv, {
    fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false,
    out: (text) => out.push(text), err: (text) => err.push(text), ...extra,
  });
  return { code, out: out.join(''), err: err.join('') };
}

const diag = (over: Partial<Diagnostic> = {}): Diagnostic => ({
  rule: 'HN101', name: 'truncated', severity: 'error', assumptions: [], loss: true, tools: ['codex'],
  path: 'AGENTS.md', line: null, message: 'cut', next: 'split it', ...over,
});

describe('~/.honorrc.json', () => {
  const broken: Case = { ...example, home: { '.honorrc.json': '{ not json' } };

  test('an unreadable file is a note with --scope all, not exit 66', () => {
    const { code, out, err } = run(['--scope', 'all', '--tool', 'codex'], broken);
    expect(err).toBe('');
    expect(code).not.toBe(66);
    expect(out).toContain('using default layout');
    expect(out).toContain('.honorrc.json');
  });

  test('it is skipped with --scope repo and with CI set', () => {
    for (const [argv, env] of [[['--scope', 'repo', '--tool', 'codex'], {}], [['--scope', 'all', '--tool', 'codex'], { CI: '1' }]] as const) {
      const { code, out } = run([...argv], broken, { env: { ...env } });
      expect(code).not.toBe(66);
      expect(out).not.toContain('.honorrc.json');
    }
  });
});

describe('--format github', () => {
  test('annotations escape properties and data', () => {
    const text = githubAnnotations([
      diag({ path: 'a,b:c%.md', line: 3, message: '100%\nnext', next: 'go' }),
      diag({ rule: 'HN203', name: 'import-cycle', severity: 'info', line: null, path: 'x.md' }),
      diag({ rule: 'HN103', name: 'near-cap', severity: 'warning', path: 'w.md' }),
    ]);
    expect(text).toContain('::error file=a%2Cb%3Ac%25.md,line=3,title=HN101 truncated::100%25%0Anext → go');
    expect(text).toContain('::notice file=x.md,title=HN203 import-cycle::');
    expect(text).toContain('::warning file=w.md,title=HN103 near-cap::');
    expect(text).not.toContain('line=null');
  });

  test('prints annotations and writes the summary', () => {
    const summaries: string[] = [];
    const { code, out } = run(['--format', 'github', '--tool', 'codex', '--scope', 'all'], example, {
      env: { GITHUB_STEP_SUMMARY: '/summary.md' }, writeSummary: (m) => summaries.push(m),
    });
    expect(code).toBe(1);
    expect(out).toMatch(/^::error file=AGENTS\.md/m);
    expect(summaries).toHaveLength(1);
    expect(summaries[0]).toContain('| Rule | Severity | Tool | Location | Message |');
  });

  test('no summary without GITHUB_STEP_SUMMARY', () => {
    const summaries: string[] = [];
    run(['--format', 'github', '--tool', 'codex'], example, { writeSummary: (m) => summaries.push(m) });
    expect(summaries).toEqual([]);
  });

  test('the summary escapes pipes', () => {
    const md = githubStepSummary({ repo: 'r', scope: 'repo', tools: 2, notes: ['n|ote'], diagnostics: [diag({ message: 'a|b', path: 'p|q.md', line: 4 })] });
    expect(md).toContain('a\\|b');
    expect(md).toContain('p\\|q.md:4');
    expect(md).toContain('2 tools');
    expect(md).toContain('### Notes');
  });

  test('errors become an annotation', () => {
    const { code, out, err } = run(['--format', 'github', '--scope', 'nope']);
    expect(code).toBe(64);
    expect(out).toMatch(/^::error title=honor::/);
    expect(err).toBe('');
  });
});

describe('--format sarif', () => {
  test('is SARIF 2.1.0 with deduplicated rules, levels and lines', () => {
    const sarif = sarifJson({
      version: '1.2.3', notes: [],
      diagnostics: [diag({ line: 7 }), diag({ path: 'b.md' }), diag({ rule: 'HN103', name: 'near-cap', severity: 'warning' }), diag({ rule: 'HN203', name: 'import-cycle', severity: 'info' })],
    }) as any;
    expect(sarif.$schema).toBe('https://json.schemastore.org/sarif-2.1.0.json');
    expect(sarif.version).toBe('2.1.0');
    const run0 = sarif.runs[0];
    expect(run0.tool.driver).toMatchObject({ name: 'honor', version: '1.2.3' });
    expect(run0.tool.driver.rules.map((r: any) => r.id)).toEqual(['HN101', 'HN103', 'HN203']);
    expect(run0.results.map((r: any) => r.level)).toEqual(['error', 'error', 'warning', 'note']);
    expect(run0.results[0].locations[0].physicalLocation).toEqual({ artifactLocation: { uri: 'AGENTS.md' }, region: { startLine: 7 } });
    expect(run0.results[1].locations[0].physicalLocation.region).toBeUndefined();
    expect(run0.results[0].properties).toMatchObject({ tool: 'codex', launchDir: '.', next: 'split it', loss: true });
  });

  test('the CLI prints valid JSON', () => {
    const { code, out } = run(['--format', 'sarif', '--tool', 'codex']);
    expect(code).toBe(1);
    const sarif = JSON.parse(out);
    expect(sarif.version).toBe('2.1.0');
    expect(sarif.runs[0].results.length).toBeGreaterThan(0);
  });

  test('an error is still valid JSON', () => {
    const { code, out } = run(['--format', 'sarif', '--scope', 'nope']);
    expect(code).toBe(64);
    expect(JSON.parse(out).version).toBe('2.1.0');
  });
});

describe('--json and --format', () => {
  test('--json equals --format json', () => {
    const a = run(['--json', '--tool', 'codex']);
    const b = run(['--format', 'json', '--tool', 'codex']);
    expect(a).toEqual(b);
    expect(JSON.parse(a.out).schema).toBe(1);
  });

  test('--json with another format is a usage error', () => {
    expect(run(['--json', '--format', 'text']).code).toBe(64);
    expect(run(['--json', '--format', 'github']).code).toBe(64);
    expect(run(['--json', '--format', 'json']).code).not.toBe(64);
  });

  test('an unknown format is a usage error', () => {
    expect(run(['--format', 'xml']).code).toBe(64);
  });

  test('github and sarif are only for the check', () => {
    for (const format of ['github', 'sarif']) {
      for (const mode of [['--list'], ['--budget'], ['--diff', 'codex,claude'], ['--find', 'x']]) {
        expect(run([...mode, '--format', format]).code).toBe(64);
      }
    }
    expect(run(['--list', '--format', 'json']).code).toBe(0);
    expect(run(['--list', '--format', 'text']).code).toBe(0);
  });
});
