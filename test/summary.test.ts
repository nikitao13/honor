import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { type Case, inMemory } from './harness.ts';

function run(c: Partial<Case>, argv: string[] = [], extra: Partial<Io> = {}): string {
  const { fs } = inMemory({ files: {}, ...c, expect: [] });
  let out = '';
  main(argv, { fs, cwd: '/w/repo', home: '/w/home', env: {}, platform: 'linux', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; }, ...extra });
  return out;
}
const text = (bytes: number): string => 'x'.repeat(bytes - 1) + '\n';

describe('when nothing is wrong', () => {
  test('every tool loads the same file', () => {
    expect(run({ files: { 'AGENTS.md': text(390) } })).toMatchInlineSnapshot(`
      "✔ No problems. All 6 tools load the same instructions.

        AGENTS.md   ~98 tokens

      Your personal files are left out; honor --scope all adds them.
      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('several files get a total', () => {
    const out = run({ files: { 'AGENTS.md': text(400), 'a/AGENTS.md': text(800) } }, ['--cwd', 'a', '--tool', 'codex,pi']);
    expect(out).toMatchInlineSnapshot(`
      "✔ No problems. Both tools load the same instructions.

        AGENTS.md     ~100 tokens
        a/AGENTS.md   ~200 tokens
        Total         ~300 tokens

      This is for a tool started in a/
      Your personal files are left out; honor --scope all adds them.
      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('the tools load different files', () => {
    const out = run({ files: { 'AGENTS.md': text(390) }, home: { '.claude/CLAUDE.md': text(60), '.codex/AGENTS.md': text(1268) } }, ['--scope', 'all']);
    expect(out).toMatchInlineSnapshot(`
      "✔ No problems, but the tools load different files.

                              Claude  Codex  Grok app  Grok CLI  OpenCode  Pi
        AGENTS.md               ●       ●       ●         ●         ●      ●
        ~/.claude/CLAUDE.md     ●       -       -         ●         ●      -
        ~/.codex/AGENTS.md      -       ●       -         -         -      -

        Tokens, about            113    415        98       113       113  98

        ● loads   - does not load

      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('one tool', () => {
    expect(run({ files: { 'AGENTS.md': text(390) } }, ['--tool', 'claude'])).toMatchInlineSnapshot(`
      "✔ No problems. Claude loads 1 file.

        AGENTS.md   ~98 tokens

      Your personal files are left out; honor --scope all adds them.
      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('no files', () => {
    expect(run({})).toMatchInlineSnapshot(`
      "✔ No problems. No instruction files found.

      Your personal files are left out; honor --scope all adds them.
      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('files that wait for a folder are counted, not listed', () => {
    const out = run({ files: { 'AGENTS.md': text(390), 'a/AGENTS.md': text(100) } }, ['--tool', 'opencode']);
    expect(out).toContain('1 more file loads only in some folders or for some files.');
    expect(run({ files: { 'a/AGENTS.md': text(100) } }, ['--tool', 'opencode'])).toContain('OpenCode loads no files at the start.');
  });
  test('ignored findings are mentioned', () => {
    const files = { 'CLAUDE.md': '@none.md\n', '.honorrc.json': '{"ignore":[{"rule":"HN201","reason":"x"}]}' };
    expect(run({ files }, ['--tool', 'claude'])).toContain('1 finding ignored by .honorrc.json');
  });
});

test('one file that the tools load in different amounts is shown for each tool', () => {
  const out = run({ files: { 'AGENTS.md': `<!-- ${'c'.repeat(2000)} -->\n${text(400)}` } }, ['--tool', 'claude,codex']);
  expect(out).toContain('Both tools load the same files, but not the same amount.');
  expect(out).toMatch(/Claude +Codex/);
});

test('a file that is cut short is marked', () => {
  const out = run({ files: { 'AGENTS.md': text(40_000) } }, ['--tool', 'codex,pi']);
  expect(out).toMatch(/AGENTS\.md +▲ +●/);
  expect(out).toContain('▲ cut short');
});

test('findings come first, then what each tool loads', () => {
  const out = run({ files: { 'AGENTS.md': text(390), 'CLAUDE.md': '@AGENTS.md\n@none.md\n' } });
  expect(out).not.toContain('No problems');
  expect(out.indexOf('HN201')).toBeLessThan(out.indexOf('The tools load different files.'));
});

test('long lists are shortened, and what differs is kept', () => {
  const home = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`.claude/rules/r${i}.md`, 'R\n']));
  const out = run({ files: { 'AGENTS.md': 'A\n' }, home }, ['--scope', 'all', '--tool', 'claude,codex']);
  expect(out).toMatch(/\d+ more; honor --json lists them all/);
  expect(out.match(/rules\/r\d+\.md/g)!.length).toBeLessThan(15);
});

test('a terminal too narrow for the table gets a list', () => {
  const c = { files: { 'AGENTS.md': text(390) }, home: { '.claude/CLAUDE.md': text(60), '.codex/AGENTS.md': text(1268) } };
  const out = run(c, ['--scope', 'all'], { tty: true, columns: 50, env: { NO_COLOR: '1' } });
  expect(out).toMatchInlineSnapshot(`
    "✔ No problems, but the tools load different files.

      AGENTS.md
        loads in Claude, Codex, Grok app, Grok CLI,
        OpenCode, Pi
      ~/.claude/CLAUDE.md
        loads in Claude, Grok CLI, OpenCode
        not in Codex, Grok app, Pi
      ~/.codex/AGENTS.md
        loads in Codex
        not in Claude, Grok app, Grok CLI, OpenCode,
        Pi

      Tokens, about
        Claude    113
        Codex     415
        Grok app   98
        Grok CLI  113
        OpenCode  113
        Pi         98

    honor --list explains every file, and names what
        honor cannot see.
    "
  `);
  for (const line of out.split('\n')) expect(line.length).toBeLessThanOrEqual(50);
});

describe('files with the same text', () => {
  const rulesText = text(1200);
  test('are one row, which names them all', () => {
    const home = { '.claude/CLAUDE.md': '@rules.md\n', '.claude/rules.md': rulesText, '.codex/AGENTS.md': rulesText.replace('\n', '\r\n'), '.config/opencode/AGENTS.md': rulesText };
    expect(run({ files: { 'AGENTS.md': text(390) }, home }, ['--scope', 'all'])).toMatchInlineSnapshot(`
      "✔ No problems, but the tools load different files.

                              Claude  Codex  Grok app  Grok CLI  OpenCode  Pi
        AGENTS.md               ●       ●       ●         ●         ●      ●
        ~/.claude/CLAUDE.md     ●       -       -         ●         -      -
        ~/.claude/rules.md      ●       ●       -         -         ●      -
          same text: ~/.codex/AGENTS.md, ~/.config/opencode/AGENTS.md

        Tokens, about            401    398        98       101       398  98

        ● loads   - does not load

      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });
  test('count as the same instructions when every tool gets one of them', () => {
    const out = run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': rulesText } }, ['--tool', 'claude,codex']);
    expect(out).toContain('Both tools load the same instructions.');
    expect(out).toMatch(/same text: (AGENTS|CLAUDE)\.md/);
  });
  test('stay apart when one tool loads both, since it reads the text twice', () => {
    const out = run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': rulesText } }, ['--tool', 'codex,grok']);
    expect(out).not.toContain('same text');
    expect(out).toMatch(/^ +CLAUDE\.md +- +●/m);
    expect(out).toMatch(/^ +AGENTS\.md +● +●/m);
  });
  test('are not mixed up with files that only look alike', () => {
    expect(run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': `y${rulesText.slice(1)}` } }, ['--tool', 'claude,codex'])).not.toContain('same text');
  });
  test('are named in a narrow terminal too', () => {
    const home = { '.claude/CLAUDE.md': rulesText, '.codex/AGENTS.md': rulesText };
    const out = run({ files: { 'AGENTS.md': text(390) }, home }, ['--scope', 'all'], { tty: true, columns: 50, env: { NO_COLOR: '1' } });
    expect(out).toContain('same text: ~/.codex/AGENTS.md');
  });
  test('do not change the json', () => {
    const { differences } = JSON.parse(run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': rulesText } }, ['--json', '--tool', 'claude,codex']));
    expect(differences.files.map((f: { path: string }) => f.path).sort()).toEqual(['AGENTS.md', 'CLAUDE.md']);
  });
});

test('the two programs called Grok Build have names of their own, and their ids still work', () => {
  const files = { 'AGENTS.md': text(390), 'CLAUDE.md': text(100) };
  expect(run({ files }, ['--tool', 'cursor,grok'])).toMatch(/^ +Grok app +Grok CLI$/m);
  expect(run({ files: { 'AGENTS.md': text(390) } }, ['--tool', 'cursor'])).toContain('Grok app loads 1 file.');
  expect(run({}, ['--help'])).toMatch(/cursor +the Grok Build app, formerly Cursor/);
});
