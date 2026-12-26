import { describe, expect, test } from 'vitest';
import { check } from '../src/lint/check.ts';
import { type Diagnostic, RULES, type RuleId } from '../src/lint/types.ts';
import { compile } from '../src/core/compile.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, casesFor, ignoringCase, inMemory } from './harness.ts';

const run = (c: Partial<Case>, tools?: string[]): Diagnostic[] => {
  const { env, scenario } = inMemory({ files: {}, expect: [], scope: 'repo', ...c });
  return check(env, specs.filter((s) => !tools || tools.includes(s.id)), scenario.scope === 'all' ? { root: scenario.root, scope: 'all' } : { root: scenario.root, scope: 'repo' }).diagnostics;
};
const lines = (found: Diagnostic[]): string[] => found.map((d) => `${d.rule} ${d.severity} ${d.tools.join('+') || '-'} ${d.path}${d.line === null ? '' : `:${d.line}`} | ${d.message}`);
const chain = (n: number): Case['files'] =>
  Object.fromEntries([['CLAUDE.md', '@d1.md\n'], ...Array.from({ length: n }, (_, i) => [`d${i + 1}.md`, i + 1 < n ? `@d${i + 2}.md\n` : 'end\n'])]);
const rule = (frontmatter: string): Case['files'] => ({ '.claude/rules/r.md': `---\n${frontmatter}\n---\nR\n`, 'src/a.ts': '' });
const cursorRule = (frontmatter: string): Case['files'] => ({ '.cursor/rules/r.mdc': `---\n${frontmatter}\n---\nR\n`, 'src/a.ts': '' });

/** For every rule: where it fires, exactly how, and a close neighbour where it does not. */
const table: Record<RuleId, { fires: Partial<Case>; as: string; silent: Partial<Case> }> = {
  HN101: {
    fires: { files: { 'AGENTS.md': { fill: 30_000 }, 'a/AGENTS.md': { fill: 5000 } } },
    as: 'HN101 error codex a/AGENTS.md:320 | 2,232 B lost when started in a (32,768 B cap, 30,000 B used by AGENTS.md)',
    silent: { files: { 'AGENTS.md': { fill: 16_384 }, 'a/AGENTS.md': { fill: 16_384 } } },
  },
  HN102: {
    fires: { files: { 'AGENTS.md': { fill: 32_768 }, 'a/AGENTS.md': 'A\n' } },
    as: 'HN102 error codex a/AGENTS.md | the whole file, 2 B, is lost when started in a (32,768 B cap, 32,768 B used by AGENTS.md)',
    silent: { files: { 'AGENTS.md': { fill: 32_766 }, 'a/AGENTS.md': 'A\n' } },
  },
  HN103: {
    fires: { files: { 'AGENTS.md': { fill: 27_853 } } },
    as: 'HN103 warning codex AGENTS.md | 27,853 B is 85% of the 32,768 B shared cap',
    silent: { files: { 'AGENTS.md': { fill: 27_852 } } },
  },
  HN104: {
    fires: { files: { 'a/CLAUDE.md': { fill: 40_001 } } },
    as: 'HN104 warning claude a/CLAUDE.md | 40,001 characters: may be cut when Claude Code reads a file nearby, at 40,000 to 200,000 depending on the model',
    silent: { files: { 'a/CLAUDE.md': { fill: 40_000 }, 'CLAUDE.md': { fill: 50_000 } } },
  },
  HN201: {
    fires: { files: { 'CLAUDE.md': 'x\n@docs/none.md\n' } },
    as: 'HN201 error claude CLAUDE.md:2 | @docs/none.md does not exist, and it is skipped silently',
    silent: { files: { 'CLAUDE.md': '@docs/some.md `@docs/none.md` @someone mail@none.md\n', 'docs/some.md': 'x\n' } },
  },
  HN202: {
    fires: { files: chain(5) },
    as: 'HN202 error claude d4.md:1 | @d5.md is more than 4 imports deep, so it is not loaded',
    silent: { files: chain(4) },
  },
  HN203: {
    fires: { files: { 'CLAUDE.md': '@a.md\n', 'a.md': 'x\n@b.md\n', 'b.md': '@a.md\n' } },
    as: 'HN203 info claude a.md:2 | a.md, b.md import each other; each loads once',
    silent: { files: { 'CLAUDE.md': '@a.md\n@b.md\n', 'a.md': '@b.md\n', 'b.md': 'x\n' } },
  },
  HN204: {
    fires: { files: { 'CLAUDE.md': '@docs/a.md\n', 'docs/a.md': 'x\n', 'p/CLAUDE.md': 'P\n' } },
    as: 'HN204 info claude CLAUDE.md:1 | @docs/a.md waits for approval when started in p',
    silent: { files: { 'CLAUDE.md': '@docs/a.md\n', 'docs/a.md': 'x\n' } },
  },
  HN205: {
    fires: { files: { 'AGENTS.md': 'x\n@docs/a.md\n', 'docs/a.md': 'x\n' } },
    as: 'HN205 info codex+grok-build+opencode+pi AGENTS.md:2 | @docs/a.md stays literal text',
    silent: { files: { 'AGENTS.md': '@docs/none.md @someone\n', 'CLAUDE.local.md': '@docs/a.md\n', 'docs/a.md': 'x\n' } },
  },
  HN301: {
    fires: { files: rule('paths:\n  - src/**\n  - lib/**/*.ts') },
    as: 'HN301 warning claude .claude/rules/r.md:4 | lib/**/*.ts matches no files',
    silent: { files: rule('paths: "src/**, *.{ts,tsx}"') },
  },
  HN302: {
    fires: { files: rule('paths: src/**\n  x: y') },
    as: 'HN302 warning claude .claude/rules/r.md:1 | the frontmatter cannot be parsed, so Claude Code always loads this rule',
    silent: { files: rule('paths: {src,lib}/**') },
  },
  HN303: {
    fires: { files: rule('description: x\nglobs: src/**') },
    as: 'HN303 warning claude .claude/rules/r.md:3 | Claude Code ignores globs, so it always loads this rule',
    silent: { files: rule('description: x\nglobs: src/**\nalwaysApply: false\npaths: src/**') },
  },
  HN304: {
    fires: { files: rule('paths: ./src/**') },
    as: 'HN304 warning claude .claude/rules/r.md:2 | ./src/** can never match in Claude Code',
    silent: { files: rule('paths: /src/**') },
  },
  HN305: {
    fires: { files: cursorRule('alwaysApply: false') },
    as: 'HN305 warning grok-build .cursor/rules/r.mdc:1 | no alwaysApply, globs or description, so Grok Build uses this rule only when someone @-mentions it',
    silent: { files: cursorRule('alwaysApply: true') },
  },
  HN306: {
    fires: { files: cursorRule('globs: src/**\nalwaysApply: true') },
    as: 'HN306 info grok-build .cursor/rules/r.mdc:2 | alwaysApply is true, so Grok Build loads this rule for every request and ignores globs',
    silent: { files: cursorRule('globs: src/**\nalwaysApply: false') },
  },
  HN401: {
    fires: { files: { 'AGENTS.override.md': ' \n', 'AGENTS.md': 'A\n' } },
    as: 'HN401 error codex+pi AGENTS.override.md | this file is blank, and it hides AGENTS.md',
    silent: { files: { 'AGENTS.override.md': 'O\n', 'AGENTS.md': 'A\n' } },
  },
  HN402: {
    fires: { files: { 'CLAUDE.md': 'one\n', 'AGENTS.md': 'two\n' } },
    as: 'HN402 info - CLAUDE.md | differs from AGENTS.md, and neither imports the other',
    silent: { files: { 'CLAUDE.md': '@AGENTS.md\none\n', 'AGENTS.md': 'two\n', 'p/AGENTS.md': 'P\n', 'p/CLAUDE.md': { link: 'AGENTS.md' }, 'q/AGENTS.md': 'Q\n', 'q/CLAUDE.md': 'Q\n\n' } },
  },
  HN403: {
    fires: { files: { 'CLAUDE.md': { link: 'none.md' } } },
    as: 'HN403 error claude+grok-build+opencode+pi CLAUDE.md | this link points at nothing, so no instructions load from it',
    silent: { files: { 'CLAUDE.md': { link: 'AGENTS.md' }, 'AGENTS.md': 'A\n', 'other.md': { link: 'none.md' }, 'CLAUDE.local.md': { link: 'none.md' } } },
  },
  HN404: {
    fires: { scope: 'all', files: { 'AGENTS.md': 'A\n', 'CLAUDE.local.md': 'L\n' } },
    as: 'HN404 warning claude AGENTS.md | loads for others but not for you: Claude Code skips this because CLAUDE.local.md exists',
    silent: { scope: 'all', files: { 'AGENTS.md': 'A\n', 'CLAUDE.md': '@AGENTS.md\n', 'CLAUDE.local.md': 'L\n' }, home: { '.claude/CLAUDE.md': 'U\n' } },
  },
  HN405: {
    fires: { files: { 'AGENTS.md': { unreadable: true }, 'a/AGENTS.md': 'A\n' } },
    as: 'HN405 error codex AGENTS.md | cannot be read, so Codex loads no project files at all when started in a',
    silent: { files: { 'AGENTS.md': 'A\n', 'other.md': { unreadable: true } } },
  },
  HN406: {
    fires: { files: { 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'A\n', 'p/AGENTS.md': 'P\n' } },
    as: 'HN406 warning claude p/AGENTS.md | Claude Code does not load this file, because CLAUDE.md exists',
    silent: { files: { 'CLAUDE.md': '@AGENTS.md\n', 'AGENTS.md': 'A\n', 'p/AGENTS.md': 'P\n', 'p/CLAUDE.md': '@AGENTS.md\n' } },
  },
  HN501: {
    fires: { files: { 'AGENTS.md': 'x'.repeat(16_001) } },
    as: 'HN501 info claude+codex+grok-build+opencode+pi+antigravity AGENTS.md | 16,001 B always loaded',
    silent: { files: { 'AGENTS.md': 'x'.repeat(16_000) } },
  },
  HN502: {
    fires: { files: { 'a/AGENTS.md': 'A\n' } },
    as: 'HN502 info codex+pi+antigravity a/AGENTS.md | loads only when started in or below a/',
    silent: { files: { 'AGENTS.md': 'A\n', '.claude/worktrees/w/AGENTS.md': 'W\n', '.claude/CLAUDE.md': 'C\n' } },
  },
  HN601: {
    fires: { files: { 'AGENTS.md': 'ok\n<!-- hidden -->\n' } },
    as: 'HN601 warning - AGENTS.md:2 | Claude Code strips this HTML comment, but Codex, Grok Build, OpenCode, Pi, Antigravity keeps it verbatim',
    silent: { files: { 'AGENTS.md': 'ok\n```\n<!-- code -->\n```\n' } },
  },
  HN602: {
    fires: { files: { 'opencode.json': '{"instructions":["https://example.com/rules.md"]}' } },
    as: 'HN602 warning opencode https://example.com/rules.md | OpenCode instructions come from a remote URL, which can change or inject untrusted instructions',
    silent: { files: { 'opencode.json': '{"instructions":["AGENTS.md"]}', 'AGENTS.md': 'A\n' } },
  },
  HN603: {
    fires: { files: { 'AGENTS.md': 'hello\u202Eworld\n' } },
    as: 'HN603 warning - AGENTS.md:1 | contains hidden Unicode characters (U+202E) that a reader cannot see',
    silent: { files: { 'AGENTS.md': '\uFEFFhello\n' } },
  },
  HN901: {
    fires: { files: { 'opencode.json': '{"instructions": [' } },
    as: 'HN901 warning opencode opencode.json | could not be read, so OpenCode was checked with its defaults',
    silent: { files: { 'opencode.json': '{"instructions": [], /* fine */ }' } },
  },
  // HN902 is emitted opt-in by --detect-versions (src/lint/versions.ts), never by check().
  HN902: {
    fires: { files: { 'AGENTS.md': 'A\n' } },
    as: '',
    silent: { files: { 'AGENTS.md': 'A\n' } },
  },
};

describe('every rule', () => {
  test('is in the table', () => expect(Object.keys(table).sort()).toEqual(Object.keys(RULES).sort()));
  test.each(Object.entries(table).filter(([id]) => id !== 'HN902'))('%s fires', (_, { fires, as }) => expect(lines(run(fires))).toContain(as));
  test.each(Object.entries(table))('%s stays silent', (id, { silent }) => expect(run(silent).filter((d) => d.rule === id)).toEqual([]));
  test('says what to do next', () => {
    for (const { fires } of Object.values(table)) for (const d of run(fires)) expect(d.next).not.toBe('');
  });
});

describe('details', () => {
  const only = (id: string, c: Partial<Case>, tools?: string[]) => lines(run(c, tools).filter((d) => d.rule === id));

  test('a file that is always cut on reading rests on an assumption, so it is a warning', () => {
    const [d] = run({ files: { 'a/CLAUDE.md': { fill: 200_001 } } }, ['claude']);
    expect(d).toMatchObject({ rule: 'HN101', severity: 'warning', cappedBy: 'A-CC-4', loss: true });
  });
  test('near-cap names the fullest folder, because the numbers are only true there', () => {
    const c = { files: { 'AGENTS.md': { fill: 20_000 }, 'a/AGENTS.md': { fill: 9000 }, 'b/AGENTS.md': { fill: 10_000 }, 'c/AGENTS.md': { fill: 10_000 } } };
    expect(only('HN103', c)).toEqual(['HN103 warning codex AGENTS.md | 30,000 B is 91% of the 32,768 B shared cap when started in b']);
  });
  test('the advice is enough to bring a file back, counting everything above it', () => {
    const sizes = { 'AGENTS.md': 33_000, 'a/AGENTS.md': 100, 'a/b/AGENTS.md': 50 };
    const found = run({ files: Object.fromEntries(Object.entries(sizes).map(([p, n]) => [p, { fill: n }])) }, ['codex']);
    const next = (path: string) => found.find((d) => d.loss && d.path === path)!.next;
    expect(next('AGENTS.md')).toContain('trim AGENTS.md by 232 B');
    expect(next('a/AGENTS.md')).toContain('trim AGENTS.md by 332 B');
    expect(next('a/b/AGENTS.md')).toContain('trim AGENTS.md by 382 B');
    const trimmed = run({ files: { 'AGENTS.md': { fill: 33_000 - 382 }, 'a/AGENTS.md': { fill: 100 }, 'a/b/AGENTS.md': { fill: 50 } } }, ['codex']);
    expect(trimmed.filter((d) => d.loss)).toEqual([]);
  });
  test('the advice looks at sizes on disk, not at what was left after a cut', () => {
    const files = { 'AGENTS.md': { fill: 17_000 }, 'a/AGENTS.md': { fill: 35_000 }, 'a/b/AGENTS.md': { fill: 500 } };
    expect(run({ files }, ['codex']).find((d) => d.path === 'a/b/AGENTS.md')!.next).toContain('trim a/AGENTS.md by 19,732 B');
  });
  test('a smaller file that still fits further down is not blamed', () => {
    const files = { 'AGENTS.md': { fill: 32_760 }, 'a/AGENTS.md': `${' '.repeat(20)}text\n`, 'a/b/AGENTS.md': 'B\n' };
    const { env, scenario } = inMemory({ files, expect: [] });
    const found = check(env, specs.filter((s) => s.id === 'codex'), { root: scenario.root, scope: 'repo', launchDir: '/w/repo/a/b' }).diagnostics;
    expect(found.find((d) => d.rule === 'HN102')).toMatchObject({
      path: 'a/AGENTS.md', message: expect.stringContaining('32,760 B used by AGENTS.md)'), next: expect.stringContaining('trim AGENTS.md by 17 B'),
    });
  });
  test('files above the repo count towards the shared limit', () => {
    const { env, scenario, fs } = inMemory({ files: { 'AGENTS.md': 'root\n', 'a/AGENTS.md': 'A\n' }, git: 'none', home: { '.codex/config.toml': 'project_root_markers = [".top"]\n' }, expect: [] });
    fs.add('/w/.top', '');
    fs.add('/w/AGENTS.md', { fill: 32_768 });
    const found = check(env, specs.filter((s) => s.id === 'codex'), { root: scenario.root, scope: 'all' }).diagnostics.filter((d) => d.rule === 'HN102');
    expect(found.map((d) => [d.message, d.next.split(',')[0]])).toEqual([
      ['the whole file, 5 B, is lost (32,768 B cap, 32,768 B used by ../AGENTS.md)', 'trim ../AGENTS.md by 5 B'],
      ['the whole file, 2 B, is lost when started in a (32,768 B cap, 32,768 B used by ../AGENTS.md)', 'trim ../AGENTS.md by 7 B'],
    ]);
  });
  test('each tool is given its own limit and its own advice', () => {
    expect(only('HN102', { files: { 'AGENTS.md': { fill: 5 * 1_048_576 } } })).toEqual([
      'HN102 error claude AGENTS.md | 5,242,880 B is over the 4,194,304 B limit, so the whole file is skipped',
      'HN102 error opencode AGENTS.md | 5,242,880 B is over the 524,288 B limit, so the whole file is skipped',
    ]);
    expect(only('HN102', { files: { 'AGENTS.md': { fill: 40_000 }, 'a/AGENTS.md': { fill: 600_000 } } })).toEqual([
      'HN102 error opencode a/AGENTS.md | 600,000 B is over the 524,288 B limit, so the whole file is skipped',
      'HN102 error codex a/AGENTS.md | the whole file, 600,000 B, is lost when started in a (32,768 B cap, 32,768 B used by AGENTS.md)',
    ]);
    expect(only('HN501', { files: { 'AGENTS.md': { fill: 40_000 } } }, ['codex', 'pi']).map((l) => l.split(' | ')[1])).toEqual(['32,768 B always loaded', '40,000 B always loaded']);
  });
  test.each(['@scope/pkg.js', '@types/three.js', '@components/Button.tsx', '@john.go', '@ops.log'])('%s may be a package, an alias or a handle, so it is only info', (name) => {
    const found = run({ files: { 'CLAUDE.md': `Ask ${name} first.\n` } }, ['claude']);
    expect(found).toMatchObject([{ rule: 'HN201', severity: 'info', loss: false, next: expect.stringContaining('backticks') }]);
  });
  test.each(['@./gone.js', '@../gone.js', '@gone.md', '@none/gone.md', '@src/gone.ts'])('%s is surely a path, so it is an error', (name) => {
    const found = run({ files: { 'p/CLAUDE.md': `${name}\n`, 'p/src/a.ts': '' } }, ['claude']);
    expect(found).toMatchObject([{ rule: 'HN201', severity: 'error', loss: true }]);
  });
  test('an alias that starts with a slash is only info, but a document outside the repo is a warning', () => {
    expect(only('HN204', { files: { 'CLAUDE.md': '@/components/Button.tsx\n' } })[0]).toContain('HN204 info');
    expect(only('HN204', { files: { 'CLAUDE.md': '@/shared/rules.md\n' } })[0]).toContain('HN204 warning');
  });
  test('an import from home is named as it was written', () => {
    expect(only('HN201', { scope: 'all', files: { 'CLAUDE.md': '@~/none.md\n' } })).toEqual(['HN201 error claude CLAUDE.md:1 | @~/none.md does not exist, and it is skipped silently']);
  });
  test('a file that waits below the launch folder is still text for the tools that never expand it', () => {
    const files = { 'AGENTS.md': '@sub/AGENTS.md\n', 'sub/AGENTS.md': 'x\n' };
    expect(only('HN205', { files }, ['codex']).length).toBe(1);
    expect(only('HN205', { files }, ['opencode']).length).toBe(1);
    expect(only('HN205', { files }, ['pi']).length).toBe(1);
  });
  test('repos that show no sign of Grok Build get the findings they got before it was covered', () => {
    const before = ['claude', 'codex', 'opencode', 'pi'];
    const key = (d: Diagnostic) => `${d.rule} ${d.severity} ${d.path}:${d.line}`;
    const typical: Partial<Case>[] = [
      { files: { 'CLAUDE.md': 'See @docs/a.md and @AGENTS.md\n', 'AGENTS.md': 'A\n', 'docs/a.md': 'x\n' } },
      { files: { 'CLAUDE.md': 'C\n', ...rule('paths: "src/**"') } },
      { files: { 'CLAUDE.md': 'C\n', ...rule('paths: "none/**"') } },
      { files: { 'AGENTS.md': 'A\n' } },
      { files: { 'AGENTS.md': 'A\n', 'CLAUDE.md': '@AGENTS.md\n', 'CLAUDE.local.md': '@docs/a.md\n', 'docs/a.md': 'x\n', ...rule('paths: "src/**"') } },
    ];
    for (const c of typical) {
      const now = run(c).filter((d) => d.tools.some((t) => before.includes(t)) || d.tools.length === 0);
      expect(now.map(key).sort()).toEqual(run(c, before).map(key).sort());
      expect(run(c).filter((d) => d.tools.length > 0 && d.tools.every((t) => !before.includes(t))).map(key)).toEqual([]);
    }
  });
  test('a note about a file that a tool reads for Claude Code shows when that tool is the one asked about', () => {
    const files = { 'CLAUDE.md': '@docs/a.md\n', 'docs/a.md': 'x\n' };
    expect(only('HN205', { files }, ['grok-build']).length).toBe(1);
    expect(only('HN205', { files }).join('\n')).not.toContain('grok-build');
  });
  test('a file cut at a limit of its own says how much to trim', () => {
    expect(only('HN101', { files: { 'AGENTS.md': { fill: 110_000 } } }, ['grok-build'])).toEqual(['HN101 error grok-build AGENTS.md:10319 | 7,600 B lost (Grok Build keeps 102,400 B of each file)']);
    const [found] = run({ files: { 'AGENTS.md': { fill: 110_000 } } }, ['grok-build']).filter((d) => d.rule === 'HN101');
    expect(found!.next).toBe('trim AGENTS.md by 7,600 B, or split it into files in deeper folders');
  });
  test('on a disk that ignores case, Agents.md and AGENTS.md are one file', () => {
    const { env, scenario } = inMemory({ files: { 'AGENTS.md': 'A\n' }, expect: [], scope: 'repo' });
    const fs = ignoringCase(env.fs);
    const { diagnostics, atStart } = check({ ...env, fs }, specs, { root: scenario.root, scope: 'repo' });
    expect(diagnostics).toEqual([]);
    expect(new Set(atStart.flatMap((r) => r.result.units.map((u) => u.path)))).toEqual(new Set(['AGENTS.md']));
  });
  test('what is in a gitignored folder is not checked, since a fresh checkout does not have it', () => {
    const files = { 'CLAUDE.md': 'C\n', 'vendor/lib/CLAUDE.md': '@docs/none.md\n' };
    expect(run({ files }).map((d) => d.path)).toContain('vendor/lib/CLAUDE.md');
    expect(run({ files: { ...files, '.gitignore': 'vendor/\n' } })).toEqual([]);
    expect(run({ files: { ...files, 'vendor/.gitignore': 'lib\n' } })).toEqual([]);
    expect(run({ files: { ...files, '.gitignore': '/vendor/*\n!/vendor/lib\n' } }).map((d) => d.path)).toContain('vendor/lib/CLAUDE.md');
    expect(run({ files: { ...files, '.gitignore': 'vendor/\n' }, scope: 'all' }).map((d) => d.path)).toContain('vendor/lib/CLAUDE.md');
  });
  test('a gitignored folder is checked when it is the one asked about', () => {
    const { env, scenario } = inMemory({ files: { '.gitignore': 'vendor/\n', 'vendor/lib/CLAUDE.md': '@docs/none.md\n' }, expect: [], scope: 'repo' });
    const found = check(env, specs, { root: scenario.root, scope: 'repo', launchDir: `${scenario.root}/vendor/lib` }).diagnostics;
    expect(found.map((d) => d.rule)).toContain('HN201');
  });
  test('what a file outside the repo holds does not matter in repo scope', () => {
    const found = [null, '', '@./gone.md\n'].map((text) => {
      const { env, scenario, fs } = inMemory({ files: { 'CLAUDE.md': '@../shared.md\n' }, expect: [], scope: 'repo' });
      if (text !== null) fs.add('/w/shared.md', text);
      return lines(check(env, specs, { root: scenario.root, scope: 'repo' }).diagnostics);
    });
    expect(found[0]).toHaveLength(1);
    expect(found[1]).toEqual(found[0]);
    expect(found[2]).toEqual(found[0]);
  });
  test('frontmatter holds no imports, and lines still count from the top', () => {
    expect(only('HN205', { files: { 'AGENTS.md': '---\nx: @a.md\n---\n@a.md\n', 'a.md': 'x\n' } }, ['codex'])).toEqual(['HN205 info codex AGENTS.md:4 | @a.md stays literal text']);
  });
  test('a broken link counts only for tools that would load it', () => {
    const tools = (c: Partial<Case>) => run(c).filter((d) => d.rule === 'HN403').map((d) => `${d.severity} ${d.path} ${d.tools}`);
    const link = { link: 'none.md' };
    expect(tools({ files: { 'AGENTS.md': link, 'CLAUDE.md': 'C\n' } })).toEqual(['error AGENTS.md codex,grok-build,opencode,pi,antigravity']);
    expect(tools({ files: { 'AGENTS.md': 'A\n', 'CLAUDE.md': link } })).toEqual(['error CLAUDE.md claude,grok-build']);
    expect(tools({ files: { 'a/b/AGENTS.md': link } })).toEqual(['error a/b/AGENTS.md claude,codex,grok-build,opencode,pi,antigravity']);
    expect(tools({ files: { '.claude/rules': { link: '../none' } } })).toEqual(['error .claude/rules claude']);
    expect(tools({ files: { '.claude/rules/team': { link: '../../none' }, '.claude/rules/x.txt': link } })).toEqual(['error .claude/rules/team claude']);
    expect(tools({ scope: 'all', files: { 'TEAM.md': link }, home: { '.codex/config.toml': 'project_doc_fallback_filenames = ["TEAM.md"]\n' } })).toEqual(['error TEAM.md codex']);
  });
  test('a listed pattern that matches nothing', () => {
    const config = '{"instructions":["docs/*.md"]}';
    const dead = (files: Case['files'], more: Partial<Case> = {}) => only('HN301', { files, ...more }, ['opencode']);
    expect(dead({ 'opencode.json': config, 'a/AGENTS.md': 'A\n' })).toEqual(['HN301 warning opencode opencode.json | docs/*.md matches no files']);
    expect(dead({ 'a/opencode.json': config, 'a/AGENTS.md': 'A\n' })).toEqual(['HN301 warning opencode a/opencode.json | docs/*.md matches no files when started in a']);
    expect(dead({ 'opencode.json': config, 'docs/x.md': 'X\n' })).toEqual([]);
    expect(dead({ 'opencode.json': config, 'a/AGENTS.md': 'A\n', 'a/docs/x.md': 'X\n' })).toEqual([]);
    expect(dead({ 'opencode.json': '{"instructions":["../docs/*.md", "/etc/*.md"]}' })).toEqual([]);
    expect(dead({ 'AGENTS.md': 'A\n' }, { scope: 'all', home: { '.config/opencode/opencode.json': config } })).toEqual([]);
  });
  test('the same missing file listed in two configs is two findings', () => {
    const config = '{"instructions":["docs/none.md"]}';
    expect(only('HN301', { files: { 'a/opencode.json': config, 'b/opencode.json': config, 'a/AGENTS.md': 'A\n', 'b/AGENTS.md': 'B\n' } })).toEqual([
      'HN301 warning opencode a/docs/none.md | listed in the OpenCode config, but it does not exist when started in a',
      'HN301 warning opencode b/docs/none.md | listed in the OpenCode config, but it does not exist when started in b',
    ]);
  });
  test('a file over the whole-file limit', () => {
    expect(only('HN102', { files: { 'AGENTS.md': { fill: 524_289 } } }, ['opencode'])).toEqual(['HN102 error opencode AGENTS.md | 524,289 B is over the 524,288 B limit, so the whole file is skipped']);
  });
  test('an import that leaves the repo gives the same finding with and without the file', () => {
    const c: Case = { files: { 'CLAUDE.md': '@../shared/x.md\n' }, scope: 'repo', expect: [] };
    const both = [false, true].map((exists) => {
      const { env, scenario, fs } = inMemory(c);
      if (exists) fs.add('/w/shared/x.md', 'X\n');
      return lines(check(env, specs, { root: scenario.root, scope: 'repo' }).diagnostics);
    });
    expect(both[0]).toEqual(both[1]);
    expect(both[0]).toEqual(['HN204 warning claude CLAUDE.md:1 | @../shared/x.md is outside the repo: it waits for approval, and other machines may not have it']);
  });
  test('a listed file that does not exist is one finding, however deep the tool is started', () => {
    expect(only('HN301', { files: { 'opencode.json': '{"instructions":["docs/none.md"]}', 'a/AGENTS.md': 'A\n' } })).toEqual([
      'HN301 warning opencode docs/none.md | listed in the OpenCode config, but it does not exist',
    ]);
  });
  test('patterns start at the folder that holds .claude', () => {
    expect(only('HN301', { files: { 'p/.claude/rules/r.md': '---\npaths: src/**\n---\nR\n', 'src/a.ts': '' } })).toHaveLength(1);
    expect(only('HN301', { files: { 'p/.claude/rules/r.md': '---\npaths: src/**\n---\nR\n', 'p/src/a.ts': '' } })).toEqual([]);
  });
  test('two files that are nearly the same look like a stale copy', () => {
    const same = 'a\nb\nc\nd\n';
    expect(only('HN402', { files: { 'CLAUDE.md': `${same}x\n`, 'AGENTS.md': `${same}y\n` } })).toEqual(['HN402 warning - CLAUDE.md | 80% the same as AGENTS.md: probably a copy that is out of date']);
    expect(only('HN402', { files: { 'CLAUDE.md': 'x\n', 'AGENTS.md': 'y\n' } }, ['claude'])).toEqual([]);
  });
  test('an unreadable file is one finding for the tools that skip it', () => {
    expect(only('HN405', { files: { 'AGENTS.md': { unreadable: true } } })).toEqual(['HN405 error claude+codex+grok-build+opencode+pi+antigravity AGENTS.md | cannot be read, so it is skipped']);
  });
  test('checking one launch folder', () => {
    const { env, scenario } = inMemory({ files: { 'AGENTS.md': { fill: 30_000 }, 'a/AGENTS.md': { fill: 5000 }, 'b/AGENTS.md': { fill: 5000 } }, expect: [] });
    const out = check(env, specs.filter((s) => s.id === 'codex'), { root: scenario.root, scope: 'repo', launchDir: '/w/repo/b' });
    expect(out.launchDirs).toEqual(['b']);
    expect(out.diagnostics.filter((d) => d.rule === 'HN101').map((d) => d.path)).toEqual(['b/AGENTS.md']);
  });
});

describe('every fixture of every tool', () => {
  const all = specs.flatMap((spec) => casesFor[spec.id]!.map(([name, c]) => [spec.id, name, spec, c] as const));
  test.each(all)('%s: each loss is reported, and nothing else counts as one: %s', (_, __, spec, c) => {
    const { env, scenario } = inMemory(c);
    const { diagnostics } = check(env, [spec], { root: scenario.root, scope: scenario.scope, launchDir: scenario.launchDir });
    const { target: _target, ...start } = scenario;
    // Without a target nothing is read yet, but a file over every model's limit is sure to be cut.
    const surelyCut = (u: { caveat?: { params: Record<string, number> } }) => u.caveat !== undefined && u.caveat.params.chars! > u.caveat.params.max!;
    const losses = compile(env, spec, start).units.filter((u) => u.reason.kind === 'loss' || surelyCut(u));
    // Links to nothing are not files, so only check knows about them. HN406 is by design for the tool, and a loss for the repo.
    const lost = diagnostics.filter((d) => d.loss && d.rule !== 'HN403' && d.rule !== 'HN406');
    expect(lost.length > 0).toBe(losses.length > 0);
    for (const unit of losses) {
      const { code, params } = unit.reason;
      const path = unit.importedFrom && code !== 'unreadable' && code !== 'oversize' ? unit.importedFrom.path : code === 'blank-shadow' ? params.winner : code === 'sibling-unreadable' ? params.cause : unit.path;
      expect(lost.map((d) => d.path)).toContain(path);
    }
    for (const d of diagnostics.filter((x) => x.severity === 'error')) {
      expect(d.assumptions, 'no error rests on an assumption').toEqual([]);
      expect(d.loss, 'only losses are errors').toBe(true);
    }
  });
});
