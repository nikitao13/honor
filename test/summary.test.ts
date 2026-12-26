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
      "┌  repo  6 tools · scope: repo
      │
      ◆  ✓ No problems  ·  All 6 tools load the same instructions
      │
      │  ✓ AGENTS.md  ~98 tokens
      │
      │  Your personal files are left out; honor --scope all adds them.
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('several files get a total', () => {
    const out = run({ files: { 'AGENTS.md': text(400), 'a/AGENTS.md': text(800) } }, ['--cwd', 'a', '--tool', 'codex,pi']);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  2 tools · scope: repo
      │
      ◆  ✓ No problems  ·  Both tools load the same instructions
      │
      │  ✓ AGENTS.md  ~100 tokens
      │  ✓ a/AGENTS.md  ~200 tokens
      │  Total  ~300 tokens
      │
      │  This is for a tool started in a/
      │  Your personal files are left out; honor --scope all adds them.
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('the tools load different files', () => {
    const out = run({ files: { 'AGENTS.md': text(390) }, home: { '.claude/CLAUDE.md': text(60), '.codex/AGENTS.md': text(1268) } }, ['--scope', 'all']);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  6 tools · scope: all
      │
      ◆  ✓ No problems  ·  2 files do not load in every tool
      │
      │                        Claude   Codex   Grok Build   OpenCode   Pi   Antigravity
      │  ───────────────────────────────────────────────────────────────────────────────
      │  Project
      │  AGENTS.md               ✓        ✓         ✓           ✓       ✓         ✓
      │
      │  Personal
      │  ~/.claude/CLAUDE.md     ✓        ○         ○           ✓       ○         ○
      │  ~/.codex/AGENTS.md      ○        ✓         ○           ○       ○         ○
      │  ───────────────────────────────────────────────────────────────────────────────
      │  Tokens                 113      415        98         113      98       98
      │
      │  ✓ loads   ○ misses
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('one tool', () => {
    expect(run({ files: { 'AGENTS.md': text(390) } }, ['--tool', 'claude'])).toMatchInlineSnapshot(`
      "┌  repo  1 tool · scope: repo
      │
      ◆  ✓ No problems  ·  Claude loads 1 file
      │
      │  ✓ AGENTS.md  ~98 tokens
      │
      │  Your personal files are left out; honor --scope all adds them.
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('no files', () => {
    expect(run({})).toMatchInlineSnapshot(`
      "┌  repo  6 tools · scope: repo
      │
      ◆  ✓ No problems  ·  No instruction files found
      │
      │  Your personal files are left out; honor --scope all adds them.
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('files that wait for a folder are counted, not listed', () => {
    const out = run({ files: { 'AGENTS.md': text(390), 'a/AGENTS.md': text(100) } }, ['--tool', 'opencode']);
    expect(out).toContain('1 more file loads only in some folders or for some files.');
    expect(run({ files: { 'a/AGENTS.md': text(100) } }, ['--tool', 'opencode'])).toContain('OpenCode loads no files at the start');
  });
  test('ignored findings are mentioned', () => {
    const files = { 'CLAUDE.md': '@none.md\n', '.honorrc.json': '{"ignore":[{"rule":"HN201","reason":"x"}]}' };
    expect(run({ files }, ['--tool', 'claude'])).toContain('1 finding ignored by .honorrc.json');
  });
});

test('one file that the tools load in different amounts is shown for each tool', () => {
  const out = run({ files: { 'AGENTS.md': `<!-- ${'c'.repeat(2000)} -->\n${text(400)}` } }, ['--tool', 'claude,codex']);
  expect(out).toContain('Both tools load the same files, but not the same amount');
  expect(out).toMatch(/Claude +Codex/);
});

test('a file that is cut short is marked', () => {
  const out = run({ files: { 'AGENTS.md': text(40_000) } }, ['--tool', 'codex,pi']);
  expect(out).toMatch(/AGENTS\.md +▲ +✓/);
  expect(out).toContain('▲ cut short');
});

test('findings come first, then what each tool loads', () => {
  const out = run({ files: { 'AGENTS.md': text(390), 'CLAUDE.md': '@AGENTS.md\n@none.md\n' } });
  expect(out).not.toContain('No problems');
  expect(out.indexOf('HN201')).toBeLessThan(out.indexOf('1 file does not load in every tool'));
});

test('long lists are shortened, and what differs is kept', () => {
  const home = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`.claude/rules/r${i}.md`, 'R\n']));
  const out = run({ files: { 'AGENTS.md': 'A\n' }, home }, ['--scope', 'all', '--tool', 'claude,codex']);
  expect(out).toMatch(/\d+ more; honor --json lists them all/);
  expect(out.match(/\br\d+\.md/g)!.length).toBeLessThan(15);
});

test('a terminal too narrow for the table gets a list', () => {
  const c = { files: { 'AGENTS.md': text(390) }, home: { '.claude/CLAUDE.md': text(60), '.codex/AGENTS.md': text(1268) } };
  const out = run(c, ['--scope', 'all'], { tty: true, columns: 50, env: { NO_COLOR: '1' } });
  expect(out).toMatchInlineSnapshot(`
    "┌  repo  6 tools · scope: all
    │
    ◆  ✓ No problems  ·  2 files do not load in every
    │  tool
    │
    │  ✓ All 6 tools load
    │    ✓ AGENTS.md  ~98 tokens
    │
    │  ○ Claude and OpenCode load
    │    ✓ ~/.claude/CLAUDE.md  ~15 tokens
    │
    │  ○ Only Codex loads
    │    ✓ ~/.codex/AGENTS.md  ~317 tokens
    │
    └  honor --list shows every file and why
    "
  `);
  for (const line of out.split('\n')) expect(line.length).toBeLessThanOrEqual(50);
});

describe('files with the same text', () => {
  const rulesText = text(1200);
  test('are one row, which names them all', () => {
    const home = { '.claude/CLAUDE.md': '@rules.md\n', '.claude/rules.md': rulesText, '.codex/AGENTS.md': rulesText.replace('\n', '\r\n'), '.config/opencode/AGENTS.md': rulesText };
    expect(run({ files: { 'AGENTS.md': text(390) }, home }, ['--scope', 'all'])).toMatchInlineSnapshot(`
      "┌  repo  6 tools · scope: all
      │
      ◆  ✓ No problems  ·  1 file does not load in every tool
      │
      │                       Claude   Codex   Grok Build   OpenCode   Pi   Antigravity
      │  ──────────────────────────────────────────────────────────────────────────────
      │  Project
      │  AGENTS.md              ✓        ✓         ✓           ✓       ✓         ✓
      │
      │  Personal
      │  rules.md +2 copies     ✓        ✓         ○           ✓       ○         ○
      │  ──────────────────────────────────────────────────────────────────────────────
      │  Tokens                401      398        98         398      98       98
      │
      │  ✓ loads   ○ misses
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('count as the same instructions when every tool gets one of them', () => {
    const out = run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': rulesText } }, ['--tool', 'claude,codex']);
    expect(out).toContain('Both tools load the same instructions');
    expect(out).toMatch(/(AGENTS|CLAUDE)\.md \+1 copy /);
  });
  test('stay apart when one tool loads both, since it reads the text twice', () => {
    const out = run({ files: { 'AGENTS.md': rulesText }, home: { '.codex/AGENTS.md': rulesText } }, ['--scope', 'all', '--tool', 'codex,pi']);
    expect(out).not.toMatch(/cop(y|ies)/);
    expect(out).toMatch(/^│ {2}~\/\.codex\/AGENTS\.md +✓ +○/m);
    expect(out).toMatch(/^│ {2}AGENTS\.md +✓ +✓/m);
  });
  test('are not mixed up with files that only look alike', () => {
    expect(run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': `y${rulesText.slice(1)}` } }, ['--tool', 'claude,codex'])).not.toMatch(/cop(y|ies)/);
  });
  test('are counted in a narrow terminal too', () => {
    const home = { '.claude/CLAUDE.md': rulesText, '.codex/AGENTS.md': rulesText };
    const out = run({ files: { 'AGENTS.md': text(390) }, home }, ['--scope', 'all'], { tty: true, columns: 50, env: { NO_COLOR: '1' } });
    expect(out).toContain('+1 copy');
  });
  test('do not change the json', () => {
    const { differences } = JSON.parse(run({ files: { 'AGENTS.md': rulesText, 'CLAUDE.md': rulesText } }, ['--json', '--tool', 'claude,codex']));
    expect(differences.files.map((f: { path: string }) => f.path).sort()).toEqual(['AGENTS.md', 'CLAUDE.md']);
  });
});

describe('Grok Build, the app that was called Cursor', () => {
  const files = { 'AGENTS.md': 'Use tabs.\n' };

  test.each([
    ['check', []],
    ['list', ['--list']],
    ['budget', ['--budget']],
    ['worst budget', ['--budget', '--worst']],
    ['find', ['--find', 'tabs']],
    ['diff', ['--diff', 'claude,grok-build']],
  ])('%s calls it Grok Build', (_, argv) => {
    const out = run({ files }, argv.includes('--diff') ? argv : [...argv, '--tool', 'grok-build']);
    expect(out).toContain('Grok Build');
    expect(out).not.toMatch(/grok-build|(?<!\.)\bcursor\b/);
  });

  test('the list says once what it was called', () => {
    expect(run({ files }, ['--list']).match(/formerly Cursor/g)).toHaveLength(1);
  });

  test('grok-build is its only id, and the grok terminal program is not mistaken for it', () => {
    const help = run({}, ['--help']);
    expect(help).toMatch(/grok-build +the Grok Build app, formerly Cursor/);
    expect(help).not.toMatch(/\bgrok\b(?!-build)/);
    for (const id of ['grok', 'cursor']) {
      expect(run({ files }, ['--tool', id])).toContain(`unknown tool ${id}; available: claude, codex, grok-build, opencode, pi`);
    }
  });
});

test.each([['budget', ['--budget']], ['worst budget', ['--budget', '--worst']], ['find', ['--find', 'tabs']]])('%s names tools as the check does', (_, argv) => {
  const out = run({ files: { 'AGENTS.md': 'Use tabs.\n', 'CLAUDE.md': 'Use tabs.\n' } }, argv);
  for (const name of ['Claude', 'Codex', 'Grok Build', 'OpenCode', 'Pi', 'Antigravity']) expect(out).toContain(name);
});

describe('a file that only points to others', () => {
  const rulesText = text(1200);
  const home = { '.claude/CLAUDE.md': '\n# My rules\n@~/.claude/rules.md\n', '.claude/rules.md': rulesText, '.codex/AGENTS.md': rulesText };
  const files = { 'AGENTS.md': text(390) };
  const both = ['--scope', 'all', '--tool', 'claude,codex'];

  test('is folded into the file it loads', () => {
    expect(run({ files, home }, both)).toMatchInlineSnapshot(`
      "┌  repo  2 tools · scope: all
      │
      ◆  ✓ No problems  ·  Both tools load the same instructions
      │
      │  ✓ ~/.claude/rules.md +1 copy  ~300 tokens
      │  ✓ AGENTS.md  ~98 tokens
      │  Total  ~406 tokens
      │
      └  honor --list shows every file and why
      "
    `);
  });
  test('is folded in a table and in a narrow terminal too', () => {
    const c = { files, home };
    const argv = ['--scope', 'all', '--tool', 'claude,codex,pi'];
    for (const extra of [{}, { tty: true, columns: 40, env: { NO_COLOR: '1' } }]) {
      const out = run(c, argv, extra);
      expect(out).toContain('Pi misses 1 file');
      expect(out).not.toContain('CLAUDE.md');
    }
  });
  test('is folded when a repo has a CLAUDE.md that imports AGENTS.md, also for a tool that reads both', () => {
    const out = run({ files: { 'AGENTS.md': text(390), 'CLAUDE.md': '@AGENTS.md\n' } });
    expect(out).toContain('All 6 tools load the same instructions');
    expect(out).not.toContain('CLAUDE.md');
  });
  test('stays when a tool reads it and does not get what it points to', () => {
    const out = run({ files, home }, ['--scope', 'all', '--tool', 'claude,codex,opencode']);
    expect(out).toMatch(/^│ {2}~\/\.claude\/CLAUDE\.md +✓ +○ +✓/m);
  });
  test.each([
    ['has text of its own', '# My rules\nBe brief.\n@~/.claude/rules.md\n'],
    ['has text beside the import', 'See @~/.claude/rules.md\n'],
    ['has a list item', '- Be brief\n@~/.claude/rules.md\n'],
    ['has a broken import too', '@~/.claude/rules.md\n@~/.claude/gone.md\n'],
    ['points to nothing', '# My rules\n'],
  ])('stays when it %s', (_, pointer) => {
    const out = run({ files, home: { ...home, '.claude/CLAUDE.md': pointer } }, both);
    expect(out).toMatch(/^│ {2}~\/\.claude\/CLAUDE\.md +✓ +○/m);
  });
  test('stays for one tool, where every file counts', () => {
    const out = run({ files, home }, ['--scope', 'all', '--tool', 'claude']);
    expect(out).toContain('Claude loads 3 files');
  });
  test('is folded when it is reached through another one', () => {
    const chain = { ...home, '.claude/CLAUDE.md': '@middle.md\n', '.claude/middle.md': '@rules.md\n' };
    const out = run({ files, home: chain }, both);
    expect(out).toContain('Both tools load the same instructions');
    expect(out).not.toContain('CLAUDE.md');
    expect(out).not.toContain('middle.md');
  });
});

describe('layouts', () => {
  const rulesText = text(1200);
  const c = {
    files: { 'AGENTS.md': text(390) },
    home: { '.claude/CLAUDE.md': '@team-rules.md\n', '.claude/team-rules.md': rulesText, '.codex/AGENTS.md': rulesText, '.config/opencode/AGENTS.md': rulesText, '.pi/agent/AGENTS.md': rulesText, '.gemini/AGENTS.md': rulesText },
  };
  const all = ['--scope', 'all'];
  const end = '│\n└  honor --list shows every file and why\n';

  test('table: files under headings, and the gap in the first line', () => {
    const out = run(c, all);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  6 tools · scope: all
      │
      ◆  ✓ No problems  ·  Grok Build misses 1 file
      │
      │                            Claude   Codex   Grok Build   OpenCode   Pi    Antigravity
      │  ────────────────────────────────────────────────────────────────────────────────────
      │  Project
      │  AGENTS.md                   ✓        ✓         ✓           ✓        ✓         ✓
      │
      │  Personal
      │  team-rules.md +4 copies     ✓        ✓         ○           ✓        ✓         ✓
      │  ────────────────────────────────────────────────────────────────────────────────────
      │  Tokens                     402      398        98         398      398       398
      │
      │  ✓ loads   ○ misses
      │
      └  honor --list shows every file and why
      "
    `);
    expect(run(c, [...all, '--layout', 'table'])).toBe(out);
    expect(Math.max(...out.split('\n').map((l) => l.length))).toBe(out.match(/│ {2}─+/)![0].length);
  });
  test('list: files under the tools that load them', () => {
    expect(run(c, [...all, '--layout', 'list'])).toBe(`┌  repo  6 tools · scope: all
│
◆  ✓ No problems  ·  Grok Build misses 1 file
│
│  ✓ All 6 tools load
│    ✓ AGENTS.md  ~98 tokens
│
│  ○ All but Grok Build load
│    ✓ ~/.claude/team-rules.md +4 copies  ~300 tokens
${end}`);
  });
  test('tools: a row for each tool, with a bar for its size', () => {
    const bar = '━'.repeat(16);
    expect(run(c, [...all, '--layout', 'tools'])).toBe(`┌  repo  6 tools · scope: all
│
◆  ✓ No problems  ·  Grok Build misses 1 file
│
│  Claude       ${bar}  402 tok  AGENTS.md, team-rules.md
│  Codex        ${bar}  398 tok  AGENTS.md, team-rules.md
│  Grok Build   ${'━'.repeat(4)}${'─'.repeat(12)}   98 tok  AGENTS.md  ○ misses team-rules.md
│  OpenCode     ${bar}  398 tok  AGENTS.md, team-rules.md
│  Pi           ${bar}  398 tok  AGENTS.md, team-rules.md
│  Antigravity  ${bar}  398 tok  AGENTS.md, team-rules.md
${end}`);
  });
  test.each(['table', 'list', 'tools'])('%s: works without colour, in plain ASCII and in a narrow terminal', (layout) => {
    expect(run(c, [...all, '--layout', layout, '--ascii'])).toMatch(/^[\x20-\x7e\n]*$/);
    const narrow = run(c, [...all, '--layout', layout], { tty: true, columns: 50, env: { NO_COLOR: '1' } });
    for (const line of narrow.split('\n')) expect(line.length).toBeLessThanOrEqual(50);
    const coloured = run(c, [...all, '--layout', layout, '--color', 'always']);
    expect(coloured.replace(/\u001b\[\d+m/g, '')).toBe(run(c, [...all, '--layout', layout]));
  });
  test.each(['table', 'list', 'tools'])('%s: says which file is cut short', (layout) => {
    const out = run({ files: { 'AGENTS.md': text(40_000) } }, ['--tool', 'codex,pi', '--layout', layout]);
    expect(out).toContain('▲');
    expect(out).toContain('cut short');
  });
  test.each(['table', 'list', 'tools'])('%s: shows the size for each tool when only that differs', (layout) => {
    const out = run({ files: { 'AGENTS.md': `<!-- ${'c'.repeat(2000)} -->\n${text(400)}` } }, ['--tool', 'claude,codex', '--layout', layout]);
    expect(out).toMatch(/\b100\b/);
    expect(out).toMatch(/\b603\b/);
  });
  test.each(['table', 'list', 'tools'])('%s: shortens long lists', (layout) => {
    const home = Object.fromEntries(Array.from({ length: 15 }, (_, i) => [`.claude/rules/r${i}.md`, `R${i}\n`]));
    const out = run({ files: { 'AGENTS.md': 'A\n' }, home }, [...all, '--tool', 'claude,codex', '--layout', layout]);
    expect(out).toMatch(/\d+ more/);
    expect(new Set(out.match(/\br\d+\.md/g)).size).toBeLessThan(15);
  });
  test('sizes stay on the line of their file in a narrow terminal', () => {
    const narrow = { tty: true, columns: 45, env: { NO_COLOR: '1' } };
    const out = run(c, [...all, '--layout', 'list'], narrow);
    expect(out).toMatch(/^│ {4}✓ ~\/…\/team-rules\.md \+4 copies +~300$/m);
    expect(out).not.toMatch(/^│? *tokens$/m);
  });
  test('files that share a name keep their folder', () => {
    const twice = { files: {}, home: { '.claude/CLAUDE.md': 'C\n', '.claude/rules/a/x.md': 'X\n', '.claude/rules/b/x.md': 'Y\n', '.claude/rules/own.md': 'Z\n' } };
    const out = run(twice, [...all, '--tool', 'claude,codex']);
    for (const name of ['~/.claude/CLAUDE.md', '~/.claude/rules/a/x.md', '~/.claude/rules/b/x.md']) expect(out).toContain(`  ${name}`);
    expect(out).toMatch(/^│ {2}own\.md/m);
  });
  test.each([
    ['two tools that miss files', { '.claude/r.md': 'R\n', '.claude/CLAUDE.md': '@r.md\n' }, 'claude,codex,pi', 'Codex and Pi miss files'],
    ['more tools', { '.claude/CLAUDE.md': 'C\n', '.codex/AGENTS.md': 'X\n' }, 'claude,codex,pi', '2 files do not load in every tool'],
  ])('the first line sums up %s', (_, home, tools, title) => {
    expect(run({ files: { 'AGENTS.md': 'A\n' , 'CLAUDE.md': '@AGENTS.md\n' }, home }, [...all, '--tool', tools])).toContain(title);
  });

  describe('setting', () => {
    const pick = (repo: unknown, home: unknown, argv: string[] = []) => run({
      files: { ...c.files, ...(repo !== null && { '.honorrc.json': JSON.stringify(repo) }) },
      home: { ...c.home, ...(home !== null && { '.honorrc.json': JSON.stringify(home) }) },
    }, [...all, ...argv]);
    const [table, list, tools] = ['table', 'list', 'tools'].map((l) => run(c, [...all, '--layout', l]));
    test('can be in the repo, in the home folder, or a flag, and the closest to the user wins', () => {
      expect(pick(null, null)).toBe(table);
      expect(pick({ layout: 'list' }, null)).toBe(list);
      expect(pick(null, { layout: 'tools' })).toBe(tools);
      expect(pick({ layout: 'list' }, { layout: 'tools' })).toBe(tools);
      expect(pick({ layout: 'list' }, { layout: 'tools' }, ['--layout', 'table'])).toBe(table);
    });
    test('is skipped for repo scope so personal preferences do not affect repo checks', () => {
      const home = { '.honorrc.json': '{"layout":"list"}' };
      const files = { 'AGENTS.md': 'A\n', 'CLAUDE.md': 'C\n' };
      expect(run({ files, home })).not.toContain('All but Claude load');
    });
    test('in the home folder can only be the layout, so that results stay the same on every machine', () => {
      expect(pick(null, { tools: ['claude'] })).toContain('~/.honorrc.json: unknown key "tools"; allowed: $schema, layout; using default layout');
    });
    test('that is wrong stops the check for repo config and warns for home config', () => {
      expect(pick({ layout: 'grid' }, null)).toBe('honor: .honorrc.json: unknown layout "grid"; available: table, list, tools\n');
      expect(pick(null, { layout: 1 })).toContain('~/.honorrc.json: unknown layout 1; available: table, list, tools; using default layout');
      expect(run(c, ['--layout', 'grid'])).toBe('honor: --layout must be table, list, tools; got grid\n');
      expect(run(c, ['--list', '--layout', 'list'])).toContain('--layout only applies to the check');
    });
    test('does not touch the json, even when the home file is broken', () => {
      expect(pick(null, { layout: 'grid' }, ['--json'])).toBe(run(c, [...all, '--json']));
    });
    test('works when the home folder is the repo', () => {
      const files = { 'AGENTS.md': 'A\n', 'CLAUDE.md': 'C\n', '.honorrc.json': '{"tools":["claude","pi"],"layout":"list"}' };
      expect(run({ files }, [], { home: '/w/repo' })).toContain('Only Claude loads');
    });
  });
});
