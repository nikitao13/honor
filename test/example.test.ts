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
      "repo   started at: ./   scope: all

                    ALWAYS              CONDITIONAL        LARGEST ALWAYS-ON FILE
        claude      10,564 B  ~2,641    1,500 B    ~375    docs/conventions.md   6,400 B
        codex       28,900 B  ~7,225    5,200 B  ~1,300    AGENTS.md            28,900 B  88% of cap
        cursor      28,900 B  ~7,225    5,200 B  ~1,300    AGENTS.md            28,900 B
        grok        33,064 B  ~8,266    6,700 B  ~1,675    AGENTS.md            28,900 B
        opencode    30,104 B  ~7,526    6,700 B  ~1,675    AGENTS.md            28,900 B
        pi          28,900 B  ~7,225    6,700 B  ~1,675    AGENTS.md            28,900 B

      ~ marks tokens: bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });

  test('compile --diff', () => {
    const { code, out } = show('--diff', 'claude,codex', '--scope', 'repo');
    expect(code).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "repo   started at: ./   target: none   scope: repo

                                          CLAUDE CODE    CODEX
        CLAUDE.md                         ● LOADED       - not read
        docs/conventions.md               ● LOADED       - not read
        src/db/CLAUDE.md                  ◐ CONDITIONAL  - not read
        AGENTS.md                         ✖ DROPPED      ● LOADED
        docs/missing.md                   ✖ DROPPED      - not read
        services/billing/AGENTS.md        ✖ DROPPED      ◐ CONDITIONAL

      Loaded by both: 0 files.
      "
    `);
  });

  test('check', () => {
    const { code, out } = show();
    expect(code).toBe(1);
    expect(out).toMatchInlineSnapshot(`
      "repo   6 tools   scope: repo

      ✖ 2 errors  ▲ 1 warning  · 5 info

      ✖ HN101 truncated      codex   services/billing/AGENTS.md:100
        1,332 B lost when started in services/billing (32,768 B cap, 28,900 B used by AGENTS.md)
        → trim AGENTS.md by 1,332 B, or raise project_doc_max_bytes
      ✖ HN201 broken-import  claude  CLAUDE.md:14
        @docs/missing.md does not exist, and it is skipped silently
        → create the file or remove the import
      ▲ HN103 near-cap       codex   AGENTS.md
        28,900 B is 88% of the 32,768 B shared cap
        → 3,868 B left for files in deeper folders

      · HN204 import-needs-approval  claude    CLAUDE.md:12  @docs/conventions.md waits for approval when started in services/billing or src/db
      · HN402 separate-files                   CLAUDE.md  differs from AGENTS.md, and neither imports the other
      · HN501 large-file             5 tools   AGENTS.md  28,900 B always loaded
      · HN502 launch-path-only       3 tools   services/billing/AGENTS.md  loads only when started in or below services/billing/
      · HN502 launch-path-only       grok, pi  src/db/CLAUDE.md  loads only when started in or below src/db/

      The tools load different files.

                              Claude  Codex  Grok app  Grok CLI  OpenCode     Pi
        CLAUDE.md               ●       -       -         ●         -        -
        docs/conventions.md     ●       -       -         -         -        -
        AGENTS.md               -       ●       ●         ●         ●        ●

        Tokens, about          2,340  7,225     7,225     7,965     7,225  7,225

        ● loads   - does not load

        2 more files load only in some folders or for some files.

      Problems were looked for from 3 folders. The files above are for a tool started in the repo root.
      Your personal files are left out; honor --scope all adds them.
      honor --list explains every file, and names what honor cannot see.
      "
    `);
  });


  test('totals', () => {
    const totals = Object.entries(at()).map(([id, { totals: t }]) => [id, t.always.bytes, t.conditional.bytes]);
    expect(totals).toEqual([['claude', 10_564, 1500], ['codex', 28_900, 5200], ['cursor', 28_900, 5200], ['grok', 33_064, 6700], ['opencode', 30_104, 6700], ['pi', 28_900, 6700]]);
  });

  test('text output', () => {
    const { env } = inMemory(example);
    let out = '';
    const io: Io = { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; } };
    expect(main(['--list'], io)).toBe(0);
    expect(main(['--list', 'services/billing/invoice.py', '--tool', 'claude,codex', '--cwd', 'services/billing'], io)).toBe(0);
    expect(out).toMatchInlineSnapshot(`
      "repo   started at: ./   target: none   scope: all

      CLAUDE CODE                                       always 10,564 B  ~2,641 tok
        ● LOADED       user     ~/.claude/CLAUDE.md                1,204 B     ~301
        ● LOADED       project  CLAUDE.md                          2,960 B     ~740
        ● LOADED       import   docs/conventions.md                6,400 B   ~1,600
                       imported by CLAUDE.md, line 12
        ◐ CONDITIONAL  nested   src/db/CLAUDE.md                   1,500 B     ~375
                       loads when Claude Code reads a file in src/db/
        ✖ DROPPED      project  AGENTS.md                         28,900 B        -
                       by design: Claude Code skips this because CLAUDE.md exists
        ✖ DROPPED      import   docs/missing.md                          -        -
                       lost: imported by CLAUDE.md, line 14, but it does not exist
        ✖ DROPPED      nested   services/billing/AGENTS.md         5,200 B        -
                       by design: Claude Code skips this because CLAUDE.md exists
        not checked: auto memory, files from --add-dir, and instructions set by an organisation

      CODEX                                             always 28,900 B  ~7,225 tok
        ● LOADED       project  AGENTS.md                         28,900 B   ~7,225
        ◐ CONDITIONAL  nested   services/billing/AGENTS.md         5,200 B   ~1,300
                       loads only if Codex is started in or below services/billing/
        not checked: Codex settings pushed by an organisation, and settings given with -c or --profile

      CURSOR                                            always 28,900 B  ~7,225 tok
        ● LOADED       project  AGENTS.md                         28,900 B   ~7,225
        ◐ CONDITIONAL  nested   services/billing/AGENTS.md         5,200 B   ~1,300
                       loads when Cursor reads a file in services/billing/
        not checked: user rules and team rules, which are set in the app or a dashboard
        not checked: a legacy .cursorrules file, which the rules page does not mention
        not checked: plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads
        not checked: the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model

      GROK BUILD CLI                                    always 33,064 B  ~8,266 tok
        ● LOADED       user     ~/.claude/CLAUDE.md                1,204 B     ~301
        ● LOADED       project  CLAUDE.md                          2,960 B     ~740
        ● LOADED       project  AGENTS.md                         28,900 B   ~7,225
        ◐ CONDITIONAL  nested   services/billing/AGENTS.md         5,200 B   ~1,300
                       loads only if Grok Build CLI is started in or below services/billing/
        ◐ CONDITIONAL  nested   src/db/CLAUDE.md                   1,500 B     ~375
                       loads only if Grok Build CLI is started in or below src/db/
        not checked: rules in .cursor/rules that load when the model reads a file: .mdc files, subfolders and globs; they depend on a setting and honor does not model them (https://github.com/xai-org/grok-build/blob/559751fdcec02d413e4c57c8832ab275e4f44980/crates/codegen/xai-grok-tools/src/implementations/cursor_rules_on_read.rs)
        not checked: switches that turn a vendor off (https://github.com/xai-org/grok-build/blob/559751fdcec02d413e4c57c8832ab275e4f44980/crates/codegen/xai-grok-config/src/compat.rs), settings pushed from the server, and [paths] extra_rule_dirs in the config
        not checked: projects the program does not trust yet, whose files it drops, and a home folder that is itself a git repo
        not checked: the global ignore file named in git config as core.excludesFile; honor reads ~/.gitignore only

      OPENCODE                                          always 30,104 B  ~7,526 tok
        ● LOADED       user     ~/.claude/CLAUDE.md                1,204 B     ~301
        ● LOADED       project  AGENTS.md                         28,900 B   ~7,225
        ◐ CONDITIONAL  nested   services/billing/AGENTS.md         5,200 B   ~1,300
                       loads when OpenCode reads a file in services/billing/
        ◐ CONDITIONAL  nested   src/db/CLAUDE.md                   1,500 B     ~375
                       loads when OpenCode reads a file in src/db/
        ✖ DROPPED      project  CLAUDE.md                          2,960 B        -
                       by design: replaced by AGENTS.md
        not checked: managed config, OPENCODE_CONFIG, and OPENCODE_CONFIG_CONTENT

      PI                                                always 28,900 B  ~7,225 tok
        ● LOADED       project  AGENTS.md                         28,900 B   ~7,225
        ◐ CONDITIONAL  nested   services/billing/AGENTS.md         5,200 B   ~1,300
                       loads only if Pi is started in or below services/billing/
        ◐ CONDITIONAL  nested   src/db/CLAUDE.md                   1,500 B     ~375
                       loads only if Pi is started in or below src/db/
        ✖ DROPPED      project  CLAUDE.md                          2,960 B        -
                       by design: replaced by AGENTS.md
        not checked: .pi/SYSTEM.md and .pi/APPEND_SYSTEM.md, which load only once Pi trusts the project

      ~tok = bytes / 4, an estimate. Bytes are exact.
      repo   started at: services/billing   target: services/billing/invoice.py   scope: all

      CLAUDE CODE                                        always 4,164 B  ~1,041 tok
        ● LOADED       user     ~/.claude/CLAUDE.md                1,204 B     ~301
        ● LOADED       project  CLAUDE.md                          2,960 B     ~740
        ◐ CONDITIONAL  import   docs/conventions.md                6,400 B   ~1,600
                       imported by CLAUDE.md, line 12; it is outside the launch folder, so Claude Code asks first
        ✖ DROPPED      project  AGENTS.md                         28,900 B        -
                       by design: Claude Code skips this because CLAUDE.md exists
        ✖ DROPPED      import   docs/missing.md                          -        -
                       lost: imported by CLAUDE.md, line 14, but it does not exist
        ✖ DROPPED      project  services/billing/AGENTS.md         5,200 B        -
                       by design: Claude Code skips this because CLAUDE.md exists
        not checked: auto memory, files from --add-dir, and instructions set by an organisation

      CODEX                                                   always 32,768 B  ~8,192 tok
        ● LOADED       project  AGENTS.md                               28,900 B   ~7,225
        ▲ TRUNCATED    project  services/billing/AGENTS.md      3,868 of 5,200 B     ~967
                       cut at line 100 of 131: 32,768 B cap, 28,900 B already used
        not checked: Codex settings pushed by an organisation, and settings given with -c or --profile

      ~tok = bytes / 4, an estimate. Bytes are exact.
      "
    `);
  });
});
