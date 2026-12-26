import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { compile } from '../src/core/compile.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const sized = (bytes: number, start = ''): string => start.padEnd(bytes, 'instructions ').slice(0, -1) + '.';
const lines = (count: number, bytes: number, last: string): string => {
  const line = `${'x'.repeat(Math.floor(bytes / count) - 1)}\n`;
  return line.repeat(count - 1) + last.padEnd(bytes - line.length * (count - 1), '.');
};

/** The repo used in docs/SPEC.md, section 4. */
const example: Case = {
  home: { '.claude/CLAUDE.md': sized(1204) },
  files: {
    'CLAUDE.md': sized(2960, `${'intro\n'.repeat(11)}@docs/conventions.md\n\n@docs/missing.md\n`),
    'docs/conventions.md': sized(6400),
    'AGENTS.md': sized(28_900),
    'services/billing/AGENTS.md': lines(131, 5200, 'end'),
    'services/billing/invoice.py': 'x',
    'src/db/CLAUDE.md': sized(1500),
  },
  expect: [],
};

const at = (cwd?: string, target?: string) => {
  const { env, scenario } = inMemory({ ...example, ...(cwd && { cwd }), ...(target && { target }) });
  return Object.fromEntries(specs.map((spec) => [spec.id, compile(env, spec, scenario)]));
};

const show = (...argv: string[]) => {
  const { env } = inMemory(example);
  let out = '';
  const io: Io = { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; } };
  return { code: main(argv, io), out };
};

describe('the documented example', () => {
  test('budget', () => {
    const { code, out } = show('--budget');
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  started at: ./ · scope: all
      │
      │                 ALWAYS            CONDITIONAL      LARGEST
      │  ─────────────────────────────────────────────────────────────────────
      │  ✓ Claude       10,564 B  ~2,641  1,500 B    ~375  docs/conventions.md  6,400 B
      │  ▲ Codex        28,900 B  ~7,225  5,200 B  ~1,300  AGENTS.md  28,900 B · 88% of cap
      │  ✓ Grok Build   31,860 B  ~7,965  6,700 B  ~1,675  AGENTS.md  28,900 B
      │  ✓ OpenCode     30,104 B  ~7,526  6,700 B  ~1,675  AGENTS.md  28,900 B
      │  ✓ Pi           28,900 B  ~7,225  6,700 B  ~1,675  AGENTS.md  28,900 B
      │  ○ Antigravity       0 B      ~0  5,200 B  ~1,300  AGENTS.md  0 B · 0% of cap
      │
      └  ~ marks tokens: bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });

  test('compile --diff', () => {
    const { code, out } = show('--diff', 'claude,codex', '--scope', 'repo');
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  Claude vs Codex · started at: ./ · target: none · scope: repo
      │
      ◆  Differs  6
      │  ○ CLAUDE.md  Claude: ✓ loaded · Codex: not read
      │  docs/
      │    ○ conventions.md  Claude: ✓ loaded · Codex: not read
      │    ✗ missing.md  Claude: ✗ dropped · Codex: not read
      │  ○ src/db/CLAUDE.md  Claude: ○ conditional · Codex: not read
      │  ○ AGENTS.md  Claude: ✗ dropped · Codex: ✓ loaded
      │  ○ services/billing/AGENTS.md  Claude: ✗ dropped · Codex: ○ conditional
      │
      └  Loaded by both: 0 files.
      "
    `);
  });

  test('check', () => {
    const { code, out } = show();
    expect(code).toBe(1);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  6 tools · scope: repo
      │
      ◆  ✗ 3 errors  ▲ 2 warnings  ○ 5 info
      │
      │  ✗ AGENTS.md:1  HN101 truncated · antigravity
      │    28,900 B lost, since the first line alone is over the limit (Antigravity keeps the whole lines in 24,000 B of each file, with what it imports)
      │    → break it into shorter lines, and keep it under 24,000 B
      │
      │  ✗ services/billing/AGENTS.md:100  HN101 truncated · codex
      │    1,332 B lost when started in services/billing (32,768 B cap, 28,900 B used by AGENTS.md)
      │    → trim AGENTS.md by 1,332 B, or raise project_doc_max_bytes
      │
      │  ✗ CLAUDE.md:14  HN201 broken-import · claude
      │    @docs/missing.md does not exist, and it is skipped silently
      │    → create the file or remove the import
      │
      │  ▲ AGENTS.md  HN103 near-cap · codex
      │    28,900 B is 88% of the 32,768 B shared cap
      │    → 3,868 B left for files in deeper folders
      │
      │  ▲ services/billing/AGENTS.md  HN406 never-loaded · claude
      │    Claude Code does not load this file, because CLAUDE.md exists
      │    → add services/billing/CLAUDE.md with the line @AGENTS.md
      │
      ◇  Info  5
      │  ○ CLAUDE.md:12  HN204 import-needs-approval · claude · @docs/conventions.md waits for approval when started in services/billing or src/db
      │  ○ CLAUDE.md  HN402 separate-files · differs from AGENTS.md, and neither imports the other
      │  ○ AGENTS.md  HN501 large-file · 4 tools · 28,900 B always loaded
      │  ○ services/billing/AGENTS.md  HN502 launch-path-only · 3 tools · loads only when started in or below services/billing/
      │  ○ src/db/CLAUDE.md  HN502 launch-path-only · pi · loads only when started in or below src/db/
      │
      ◆  3 files do not load in every tool
      │
      │                        Claude   Codex   Grok Build   OpenCode    Pi     Antigravity
      │  ──────────────────────────────────────────────────────────────────────────────────
      │  CLAUDE.md               ✓        ○         ✓           ○         ○          ○
      │  docs/conventions.md     ✓        ○         ○           ○         ○          ○
      │  AGENTS.md               ○        ✓         ✓           ✓         ✓          ▲
      │  ──────────────────────────────────────────────────────────────────────────────────
      │  Tokens                2,340    7,225     7,965       7,225     7,225        0
      │
      │  ✓ loads   ▲ cut short   ○ misses
      │
      │  2 more files load only in some folders or for some files.
      │
      │  Problems were looked for from 3 folders. The files above are for a tool started in the repo root.
      │  Your personal files are left out; honor --scope all adds them.
      │
      └  honor --list shows every file and why
      "
    `);
  });


  test('totals', () => {
    const totals = Object.entries(at()).map(([id, { totals: t }]) => [id, t.always.bytes, t.conditional.bytes]);
    expect(totals).toEqual([['claude', 10_564, 1500], ['codex', 28_900, 5200], ['grok-build', 31_860, 6700], ['opencode', 30_104, 6700], ['pi', 28_900, 6700], ['antigravity', 0, 5200]]);
  });

  test('text output', () => {
    const { env } = inMemory(example);
    let out = '';
    const io: Io = { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; } };
    expect(main(['--list'], io)).toBe(0);
    expect(main(['--list', 'services/billing/invoice.py', '--tool', 'claude,codex', '--cwd', 'services/billing'], io)).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "┌  repo  started at: ./ · target: none · scope: all
      │
      ◆  Claude Code  always 10,564 B · ~2,641 tok
      │  Loaded
      │    ✓ ~/.claude/CLAUDE.md  1,204 B · ~301 tok · user
      │    ✓ CLAUDE.md  2,960 B · ~740 tok · project
      │    ✓ docs/conventions.md  6,400 B · ~1,600 tok · import
      │      └ imported by CLAUDE.md, line 12
      │  Conditional
      │    ○ src/db/CLAUDE.md  1,500 B · ~375 tok · nested
      │      └ loads when Claude Code reads a file in src/db/
      │  Dropped
      │    ✗ AGENTS.md  28,900 B · project
      │      └ by design: Claude Code skips this because CLAUDE.md exists
      │    ✗ docs/missing.md  import
      │      └ lost: imported by CLAUDE.md, line 14, but it does not exist
      │    ✗ services/billing/AGENTS.md  5,200 B · nested
      │      └ by design: Claude Code skips this because CLAUDE.md exists
      │  · not checked: auto memory, files from --add-dir, and instructions set by an organisation
      │
      ◆  Codex  always 28,900 B · ~7,225 tok
      │  Loaded
      │    ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads only if Codex is started in or below services/billing/
      │  · not checked: Codex settings pushed by an organisation, and settings given with -c or --profile
      │
      ◆  Grok Build (formerly Cursor)  always 31,860 B · ~7,965 tok
      │  Loaded
      │    ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │    ✓ CLAUDE.md  2,960 B · ~740 tok · project
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads when Grok Build reads a file in services/billing/
      │    ○ src/db/CLAUDE.md  1,500 B · ~375 tok · nested
      │      └ loads when Grok Build reads a file in src/db/
      │  · not checked: user rules and team rules, which are set in the app or a dashboard
      │  · not checked: the setting that leaves out CLAUDE.md files ("Include Third-Party Plugins, Skills, and Other Configs"), and files that .cursorignore lists
      │  · not checked: plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads
      │  · not checked: the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model
      │
      ◆  OpenCode  always 30,104 B · ~7,526 tok
      │  Loaded
      │    ✓ ~/.claude/CLAUDE.md  1,204 B · ~301 tok · user
      │    ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads when OpenCode reads a file in services/billing/
      │    ○ src/db/CLAUDE.md  1,500 B · ~375 tok · nested
      │      └ loads when OpenCode reads a file in src/db/
      │  Dropped
      │    ✗ CLAUDE.md  2,960 B · project
      │      └ by design: replaced by AGENTS.md
      │  · not checked: managed config, OPENCODE_CONFIG, and OPENCODE_CONFIG_CONTENT
      │
      ◆  Pi  always 28,900 B · ~7,225 tok
      │  Loaded
      │    ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads only if Pi is started in or below services/billing/
      │    ○ src/db/CLAUDE.md  1,500 B · ~375 tok · nested
      │      └ loads only if Pi is started in or below src/db/
      │  Dropped
      │    ✗ CLAUDE.md  2,960 B · project
      │      └ by design: replaced by AGENTS.md
      │  · not checked: .pi/SYSTEM.md and .pi/APPEND_SYSTEM.md, which load only once Pi trusts the project
      │
      ◆  Antigravity  always 0 B · ~0 tok
      │  Loaded
      │    ▲ AGENTS.md  0 of 28,900 B · ~0 tok · cut short · project
      │      └ cut at line 1 of 1: 24,000 B cap, 0 B already used
      │  Conditional
      │    ○ services/billing/AGENTS.md  5,200 B · ~1,300 tok · nested
      │      └ loads only if Antigravity is started in or below services/billing/
      │  · not checked: how the desktop app differs over the shared limit: app 2.43.1 then drops files from the home folder that agy 1.6.4 still loads
      │  · not checked: rules.json files, which can leave out rules or add others, and personal_customization_dir in .gemini/config.json
      │  · not checked: rules that plugins bring, and folders added with --add-dir
      │
      └  ~tok = bytes / 4, an estimate. Bytes are exact.
      ┌  repo  started at: services/billing · target: services/billing/invoice.py · scope: all
      │
      ◆  Claude Code  always 4,164 B · ~1,041 tok
      │  Loaded
      │    ✓ ~/.claude/CLAUDE.md  1,204 B · ~301 tok · user
      │    ✓ CLAUDE.md  2,960 B · ~740 tok · project
      │  Conditional
      │    ○ docs/conventions.md  6,400 B · ~1,600 tok · import
      │      └ imported by CLAUDE.md, line 12; it is outside the launch folder, so Claude Code asks first
      │  Dropped
      │    ✗ AGENTS.md  28,900 B · project
      │      └ by design: Claude Code skips this because CLAUDE.md exists
      │    ✗ docs/missing.md  import
      │      └ lost: imported by CLAUDE.md, line 14, but it does not exist
      │    ✗ services/billing/AGENTS.md  5,200 B · project
      │      └ by design: Claude Code skips this because CLAUDE.md exists
      │  · not checked: auto memory, files from --add-dir, and instructions set by an organisation
      │
      ◆  Codex  always 32,768 B · ~8,192 tok
      │  ✓ AGENTS.md  28,900 B · ~7,225 tok · project
      │  ▲ services/billing/AGENTS.md  3,868 of 5,200 B · ~967 tok · cut short · project
      │    └ cut at line 100 of 131: 32,768 B cap, 28,900 B already used
      │  · not checked: Codex settings pushed by an organisation, and settings given with -c or --profile
      │
      └  ~tok = bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });
});
