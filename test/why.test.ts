import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { type Case, inMemory } from './harness.ts';

const filler = (count: number, width: number): string => `${'x'.repeat(width - 1)}\n`.repeat(count);

/** The repo in docs/SPEC.md, section 4, with rules to look for. Codex cuts the billing file at line 88. */
const example: Case = {
  home: { '.claude/CLAUDE.md': 'Prefer SHORT answers.\n' },
  files: {
    'CLAUDE.md': `${'intro\n'.repeat(11)}@docs/conventions.md\n`,
    'docs/conventions.md': `${'c\n'.repeat(11)}Use conventional commits.\n`,
    'AGENTS.md': filler(289, 100),
    'services/billing/AGENTS.md': `${filler(87, 44)}${'y'.repeat(30)}straddles the cut\n${filler(15, 40)}Round half to even, after tax.\n`,
    'services/billing/invoice.py': 'x',
    'src/db/CLAUDE.md': 'd\n',
  },
  expect: [],
};

function run(argv: string[], c: Case = example) {
  const { env } = inMemory(c);
  let out = '';
  let err = '';
  const io: Io = { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: (t) => { err += t; } };
  const code = main(['--find', ...argv], io);
  return { code, out, err };
}
const one = (content: string, query: string, extra: Partial<Case> = {}, ...argv: string[]) =>
  run([query, '--tool', 'claude', ...argv], { files: { 'CLAUDE.md': content }, expect: [], ...extra }).out;

describe('text output', () => {
  test('a nested rule, started at the root', () => {
    const { code, out } = run(['round half to even', 'services/billing/invoice.py']);
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  started at: ./ · target: services/billing/invoice.py · scope: all
      │
      ◆  services/billing/AGENTS.md:104
      │  "Round half to even, after tax."
      │  ✗ Claude       dropped · by design: Claude Code skips this because CLAUDE.md exists
      │  ✗ Codex        dropped · by design: not on the launch path; try --cwd services/billing
      │  ✓ Grok Build   loaded · loads when the target is read
      │  ✓ OpenCode     loaded · loads when the target is read
      │  ✗ Pi           dropped · by design: not on the launch path; try --cwd services/billing
      │  ✗ Antigravity  dropped · by design: not on the launch path; try --cwd services/billing
      │
      └  1 match in 1 file. Loaded by Grok Build, OpenCode.
      "
    `);
  });
  test('the same rule, started beside it', () => {
    expect(run(['round half to even', '--cwd', 'services/billing']).out).toMatchInlineSnapshot(`
      "┌  repo  started at: services/billing · target: none · scope: all
      │
      ◆  services/billing/AGENTS.md:104
      │  "Round half to even, after tax."
      │  ✗ Claude       dropped · by design: Claude Code skips this because CLAUDE.md exists
      │  ✗ Codex        dropped · lost: past the cut at line 88 (32,768 B cap, 28,900 B already used)
      │  ✓ Grok Build   loaded
      │  ✓ OpenCode     loaded
      │  ✓ Pi           loaded
      │  ✓ Antigravity  loaded
      │
      └  1 match in 1 file. Loaded by Grok Build, OpenCode, Pi, Antigravity.
      "
    `);
  });
  test('an imported rule', () => {
    expect(run(['conventional commits', '--cwd', 'services/billing']).out).toMatchInlineSnapshot(`
      "┌  repo  started at: services/billing · target: none · scope: all
      │
      ◆  docs/conventions.md:12
      │  "Use conventional commits."
      │  ○ Claude  conditional · imported by CLAUDE.md, line 12; it is outside the launch folder, so Claude Code asks first
      │  - not read: Codex, Grok Build, OpenCode, Pi, Antigravity
      │
      └  1 match in 1 file. No tool loads it. Conditional for Claude.
      "
    `);
  });
  test('no match', () => {
    const { code, out } = run(['tabs not spaces']);
    expect(code).toBe(3);
    expect(out).toBe('No match for "tabs not spaces" in the 6 instruction files found.\n');
  });
});

describe('fate of one line', () => {
  const codex = (query: string) => run([query, '--tool', 'codex', '--cwd', 'services/billing', '--json']);
  const status = (query: string) => JSON.parse(codex(query).out).matches.at(-1).tools[0].status;
  test('before, across and after the cut', () => {
    const [before, across, after] = [status('xxxx'), status('straddles the cut'), status('round half')];
    expect(across).toBe('TRUNCATED');
    expect(after).toBe('DROPPED');
    expect(JSON.parse(codex('xxxx').out).matches[0].tools[0].status).toBe('LOADED');
    expect(before).toBe('DROPPED');
  });
  test('text removed before loading', () => {
    expect(one('a\n\n<!-- secret rule -->\n\nb\n', 'secret rule')).toContain('✗ Claude  dropped · lost: ');
    expect(one('---\nowner: secret rule\n---\nb\n', 'secret rule')).toContain('✗ Claude  dropped · lost: ');
  });
  test('removed text in a file that would load later', () => {
    const out = run(['secret rule', '--tool', 'claude'], { files: { 'sub/CLAUDE.md': 'a\n\n<!-- secret rule -->\n\nb\n' }, expect: [] }).out;
    expect(out).toContain('✗ Claude  dropped');
    expect(out).not.toContain('conditional');
  });
  test('a second copy on the line that does load counts', () => {
    expect(one('<!-- rule --> rule\n', 'rule')).toContain('✓ Claude  loaded');
  });
});

describe('search', () => {
  test('ignores case, and takes special characters as they are', () => {
    expect(one('Use a.b (always)\n', 'A.B (ALWAYS)')).toContain('CLAUDE.md:1');
    expect(run(['a.b'], { files: { 'CLAUDE.md': 'axb\n' }, expect: [] }).code).toBe(3);
  });
  test('byte positions hold with accents, CRLF and a byte-order mark', () => {
    const out = one('\ufeffÉté İ 😀 règle\r\nnext\r\n', 'RÈGLE');
    expect(out).toContain('CLAUDE.md:1');
    expect(out).toContain('"Été İ 😀 règle"');
  });
  test('a file several tools know is searched once', () => {
    const { matches } = JSON.parse(run(['rule', '--json'], { files: { 'AGENTS.md': 'rule\n', 'CLAUDE.md': '@AGENTS.md\n' }, expect: [] }).out);
    expect(matches).toHaveLength(1);
    expect(matches[0].tools.map((t: { status: string }) => t.status)).toEqual(['LOADED', 'LOADED', 'LOADED', 'LOADED', 'LOADED', 'LOADED']);
  });
  test('a long line is shortened around the match', () => {
    const line = one(`${'a '.repeat(300)}needle${' b'.repeat(300)}\n`, 'needle').split('\n')[3]!;
    expect(line).toContain('needle');
    expect(line.length).toBeLessThan(140);
  });
  test('multiple matches in one file share one header and collapse unread tools', () => {
    const out = run(['rule'], { files: { 'CLAUDE.md': 'first rule\nsecond rule\n' }, expect: [] }).out;
    expect(out.match(/CLAUDE\.md/g)).toHaveLength(1);
    expect(out).toContain('L1  first rule');
    expect(out).toContain('L2  second rule');
    expect(out).toContain('- not read: Codex');
  });
  test('control characters are not printed', () => {
    expect(one('rule \u001b[31mred\n', 'rule')).not.toContain('\u001b');
  });
  test('a custom config folder is found', () => {
    const c: Case = { env: { CLAUDE_CONFIG_DIR: '{{home:cfg}}' }, home: { 'cfg/CLAUDE.md': 'rule\n' }, files: {}, expect: [] };
    expect(run(['rule', '--tool', 'claude'], c).out).toContain('$CLAUDE_CONFIG_DIR/CLAUDE.md:1');
  });
});

describe('json', () => {
  test('leaves out the text of files outside the repo', () => {
    const { out } = run(['short answers', '--json']);
    expect(out).not.toContain('Prefer');
    expect(JSON.parse(out).matches[0]).toMatchObject({ path: '~/.claude/CLAUDE.md', line: 1, outsideRepo: true });
  });
  test('no match', () => {
    const { code, out } = run(['nothing like this', '--json']);
    expect(code).toBe(3);
    expect(JSON.parse(out)).toMatchObject({ command: 'find', exitCode: 3, matches: [], filesSearched: 6 });
  });
});

test.each([[[]], [['  ']], [['a\nb']], [['a', 'services', 'c']]])('bad arguments: %j', (argv) => {
  expect(run(argv).code).toBe(64);
});
