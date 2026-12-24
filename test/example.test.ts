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

describe('the documented example', () => {
  test('totals', () => {
    const totals = Object.entries(at()).map(([id, { totals: t }]) => [id, t.always.bytes, t.conditional.bytes]);
    expect(totals).toEqual([['claude', 10_564, 1500], ['codex', 28_900, 5200], ['opencode', 30_104, 6700], ['pi', 28_900, 6700]]);
  });

  test('text output', () => {
    const { env } = inMemory(example);
    let out = '';
    const io: Io = { ...env, cwd: '/w/repo', tty: false, out: (t) => { out += t; }, err: (t) => { out += t; } };
    expect(main(['compile'], io)).toBe(0);
    expect(main(['compile', 'services/billing/invoice.py', '--tool', 'claude,codex', '--cwd', 'services/billing'], io)).toBe(0);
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
