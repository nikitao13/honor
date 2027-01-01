import * as fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { compile } from '../src/core/compile.ts';
import type { CompiledContext, Platform } from '../src/core/types.ts';
import { claude } from '../src/specs/claude.ts';
import { codex } from '../src/specs/codex.ts';
import { opencode } from '../src/specs/opencode.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, cases, casesFor, inMemory } from './harness.ts';

const run = (c: Case, platform?: Platform, spec = codex): CompiledContext => {
  const { env, scenario } = inMemory(c, platform);
  return compile(env, spec, scenario);
};
const summary = (r: CompiledContext): string[] =>
  r.units.map((u) => `${u.status} ${u.path} ${u.reason.code} ${u.loaded.bytes}`);
const named = (name: string): Case => cases.find(([n]) => n === name)![1];

test.each(specs.flatMap((s) => casesFor[s.id]!.map(([name, c]) => [s.id, name, s, c] as const)))('%s segments cover each file: %s', (_, __, spec, c) => {
  for (const unit of run(c, 'linux', spec).units) {
    let at = 0;
    for (const segment of unit.segments) {
      expect(segment.start).toBe(at);
      expect(segment.end).toBeGreaterThan(at);
      at = segment.end;
    }
    expect(at).toBe(unit.file.bytes);
  }
});

test('no two fixtures of a tool share a golden file', () => {
  for (const [id, list] of Object.entries(casesFor)) {
    const files = list.map(([name]) => name.replace(/[^\w.]+/g, '-'));
    expect(files.filter((f, i) => files.indexOf(f) !== i), id).toEqual([]);
  }
});

// Claude Code loads rule files in the order the disk lists them, each followed by its imports. The conformance run can undo
// that order only between the rule files, so an import from elsewhere would pass on one disk and fail on the next.
test('no claude fixture depends on the order the disk lists rule files in', () => {
  const folder = (path: string) => /^(.*\.claude\/rules\/).*\.md$/.exec(path)?.[1];
  for (const [name, c] of casesFor.claude!) {
    const rules = [...Object.keys(c.files), ...Object.keys(c.home ?? {}).map((p) => `~/${p}`)].map(folder);
    for (const unit of run(c, 'linux', claude).units) {
      const from = unit.importedFrom && folder(unit.importedFrom.path);
      if (!from || unit.order === null || folder(unit.path) === from) continue;
      expect(rules.filter((r) => r === from).length, `${name}: ${unit.path}`).toBe(1);
    }
  }
});

test('every tool with fixtures has a spec', () => {
  expect(specs.map((s) => s.id).sort()).toEqual(Object.keys(casesFor).sort());
});

describe.each(specs.map((s) => [s.id, s] as const))('%s fixtures', (id, spec) => {
  test.each(casesFor[id]!)('%s', async (name, c) => {
    const result = run(c, 'linux', spec);
    // An expectation may leave out the byte count; the golden file always has it.
    const actual = summary(result).map((line, i) => (/ \d+$/.test(c.expect[i] ?? '') ? line : line.replace(/ \d+$/, '')));
    expect(actual).toEqual(c.expect);
    const file = name.replace(/[^\w.]+/g, '-');
    await expect(JSON.stringify(result, null, 2) + '\n').toMatchFileSnapshot(`golden/${id}/${file}.json`);
  });

  test.each(casesFor[id]!)('same result on every platform: %s', (_, c) => {
    const linux = JSON.stringify(run(c, 'linux', spec));
    if (c.differsOnWindows) expect(JSON.stringify(run(c, 'win32', spec))).not.toBe(linux);
    else expect(JSON.stringify(run(c, 'win32', spec))).toBe(linux);
    expect(JSON.stringify(run(c, 'darwin', spec))).toBe(linux);
  });
});

describe('details', () => {
  test('explains a cut', () => {
    const unit = run(named('shared budget cuts the second file and drops the third')).units[1]!;
    expect(unit.truncation).toMatchObject({ max: 32768, usedBefore: 20000, keptBytes: 12768, lostBytes: 7232, splitsCharacter: false });
    const kept = new TextDecoder().decode(new TextEncoder().encode(fillText(20000)).slice(0, 12768));
    expect(unit.truncation!.cutLine).toBe(kept.split('\n').length);
    expect(unit.truncation!.totalLines).toBe(fillText(20000).split('\n').length - 1);
  });

  test('notices a split character', () => {
    const unit = run(named('cut inside a multi-byte character')).units[1]!;
    expect(unit.truncation!.splitsCharacter).toBe(true);
  });

  test('only a lost file counts as a loss', () => {
    const kinds = (name: string) => run(named(name)).units.filter((u) => u.status === 'DROPPED').map((u) => u.reason.kind);
    expect(kinds('override replaces its sibling')).toEqual(['by-design']);
    expect(kinds('blank project override loses the real file')).toEqual(['loss', 'by-design']);
    expect(kinds('shared budget cuts the second file and drops the third')).toEqual(['loss']);
    expect(kinds('file below launch directory with a target')).toEqual(['by-design']);
  });

  test('says when it assumed the project is trusted', () => {
    expect(run(named('repo scope ignores home and assumes trust')).notes.join()).toMatch(/trusted/);
    expect(run(named('override replaces its sibling')).notes).toEqual([]);
  });

  test('reads trust keys written in another case on Windows only', () => {
    const c = structuredClone(named('trusted project config beats user config'));
    c.home!['.codex/config.toml'] = "project_doc_max_bytes = 100\n[projects.'c:\\W\\REPO']\ntrust_level = \"trusted\"\n[projects.'/W/REPO']\ntrust_level = \"trusted\"\n";
    expect(summary(run(c, 'win32'))).toEqual(['TRUNCATED AGENTS.md cut 4']);
    expect(summary(run(c, 'linux'))).toEqual(['LOADED AGENTS.md on-walk 9']);
  });

  test('finds trust through a linked launch directory', () => {
    const c = structuredClone(named('trusted project config beats user config'));
    const { env, scenario, fs } = inMemory(c);
    fs.add('/w/link', { link: 'repo' });
    const linked = { ...scenario, root: '/w/link', launchDir: '/w/link' };
    expect(summary(compile(env, codex, linked))).toEqual(['TRUNCATED AGENTS.md cut 4']);
  });

  test('a file above the repo root is marked', () => {
    const { env, scenario } = inMemory({ files: { 'AGENTS.md': 'ROOT\n', 'a/AGENTS.md': 'A\n' }, cwd: 'a', expect: [] });
    const result = compile(env, codex, { ...scenario, root: '/w/repo/a' });
    expect(result.units.map((u) => [u.path, u.outsideRepo])).toEqual([['../AGENTS.md', true], ['AGENTS.md', false]]);
  });

  test('an unreadable user file falls through', () => {
    const result = run({ home: { '.codex/AGENTS.override.md': { unreadable: true }, '.codex/AGENTS.md': 'G\n' }, files: {}, expect: [] });
    expect(summary(result)).toEqual(['LOADED ~/.codex/AGENTS.md user-file 1', 'DROPPED ~/.codex/AGENTS.override.md unreadable 0']);
  });

  test('uses the config directory named by the environment', () => {
    const { env, scenario, fs } = inMemory({ files: {}, home: { '.codex/AGENTS.md': 'OLD\n' }, expect: [] });
    fs.add('/w/other/AGENTS.md', 'NEW\n');
    const result = compile({ ...env, env: { CODEX_HOME: '/w/other' } }, codex, scenario);
    expect(summary(result)).toEqual(['LOADED $CODEX_HOME/AGENTS.md user-file 3']);
  });

  test.each([
    [claude, 'CLAUDE_CONFIG_DIR', 'Claude Desktop', '.claude'],
    [codex, 'CODEX_HOME', 'the ChatGPT desktop app', '.codex'],
  ] as const)('warns that a desktop app may not see the variable: case %#', (spec, name, app, folder) => {
    const { env, scenario } = inMemory({ files: {}, expect: [] });
    const notes = (value: string | undefined, scope: 'all' | 'repo' = 'all') =>
      compile({ ...env, env: { [name]: value } }, spec, { ...scenario, scope }).notes;
    expect(notes('/w/other')).toEqual([
      `$${name} is set here, so honor looked for user files there. If only your terminal sets it, ${app} may use ~/${folder} instead.`,
    ]);
    expect(notes(undefined)).toEqual([]);
    expect(notes(`${env.home}/${folder}/`), 'same folder as the default').toEqual([]);
    expect(notes('/w/other', 'repo'), 'user files are not read').toEqual([]);
  });

  test('a broken config file is noted and defaults are used', () => {
    const result = run({ home: { '.codex/config.toml': 'project_doc_max_bytes = = 4' }, files: { 'AGENTS.md': 'ROOT\n' }, expect: [] });
    expect(summary(result)).toEqual(['LOADED AGENTS.md on-walk 5']);
    expect(result.notes.join()).toMatch(/~\/\.codex\/config\.toml/);
  });

  test('a setting of the wrong type is noted and the default is used', () => {
    const result = run({ home: { '.codex/config.toml': 'project_doc_max_bytes = "4"' }, files: { 'AGENTS.md': 'ABCDEFGH\n' }, expect: [] });
    expect(summary(result)).toEqual(['LOADED AGENTS.md on-walk 9']);
    expect(result.notes.join()).toMatch(/project_doc_max_bytes/);
  });

  test('ignores dependency and git directories when looking below the launch directory', () => {
    const result = run({ files: { 'node_modules/x/AGENTS.md': 'X\n', '.git/AGENTS.md': 'X\n', 'src/AGENTS.md': 'S\n' }, expect: [] });
    expect(summary(result)).toEqual(['CONDITIONAL src/AGENTS.md needs-launch-dir 0']);
  });

  test('totals add up', () => {
    const { totals } = run(named('three-level walk loads root first'));
    expect(totals).toEqual({ always: { bytes: 15, estTokens: 6 }, onRead: { bytes: 0, estTokens: 0 }, conditional: { bytes: 2, estTokens: 1 } });
  });

  test('never emits an absolute path', () => {
    for (const [, c] of cases) for (const p of ['linux', 'win32'] as const) expect(JSON.stringify(run(c, p))).not.toMatch(/\/w\/|C:/);
  });

  test('repo scope ignores config-listed paths outside the repo', () => {
    const c: Case = {
      scope: 'repo',
      home: { 'notes.md': 'HOME\n' },
      files: {
        'opencode.json': '{"instructions":["/w/home/notes.md","/w/home/gone.md","../outside.md","inside.md"]}',
        'inside.md': 'IN\n',
      },
      expect: [],
    };
    const { env, scenario, fs } = inMemory(c, 'linux');
    fs.add('/w/outside.md', 'OUT\n');
    expect(summary(compile(env, opencode, scenario))).toEqual(['LOADED inside.md config-listed 3']);
  });

  test('env flags do not trim whitespace and respect precedence chains', () => {
    const base: Case = { files: { 'AGENTS.md': 'A\n' }, expect: [] };
    expect(summary(run({ ...base, env: { OPENCODE_DISABLE_PROJECT_CONFIG: ' true ' } }, 'linux', opencode))).toEqual(['LOADED AGENTS.md on-walk 2']);
    expect(
      summary(run({ ...base, env: { OPENCODE_CONFIG_PROJECT_DISABLE: '0', OPENCODE_DISABLE_PROJECT_CONFIG: '1' } }, 'linux', opencode)),
    ).toEqual(['LOADED AGENTS.md on-walk 2']);
    expect(summary(run({ ...base, env: { OPENCODE_CONFIG_PROJECT_DISABLE: '1' } }, 'linux', opencode))).toEqual(['DROPPED AGENTS.md disabled 0']);
  });

  test('config-listed symlinks deduplicate by real path', () => {
    const c: Case = {
      files: {
        'opencode.json': '{"instructions":["link.md","target.md"]}',
        'target.md': 'T\n',
        'link.md': { link: 'target.md' },
      },
      expect: [],
    };
    expect(summary(run(c, 'linux', opencode))).toEqual(['LOADED target.md config-listed 2']);
  });
});

function fillText(n: number): string {
  const { fs } = inMemory({ files: { f: { fill: n } }, expect: [] });
  return new TextDecoder().decode(fs.readFile('/w/repo/f'));
}

describe('properties', () => {
  const chain = fc.array(fc.oneof(fc.string({ unit: 'binary', maxLength: 60 }), fc.constantFrom('', ' \n', '\r\n\t', '€€€')), { minLength: 1, maxLength: 6 });
  const build = (texts: string[], cap: number): Case => {
    const files: Case['files'] = {};
    texts.forEach((t, i) => { files['d/'.repeat(i) + 'AGENTS.md'] = t; });
    return { files, cwd: 'd/'.repeat(texts.length - 1).slice(0, -1), home: { '.codex/config.toml': `project_doc_max_bytes = ${cap}\n` }, expect: [] };
  };

  test('segments cover each file exactly and budgets hold', async () => {
    await fc.assert(fc.property(chain, fc.integer({ min: 1, max: 150 }), (texts, cap) => {
      const result = run(build(texts, cap));
      let used = 0;
      for (const u of result.units) {
        let at = 0;
        let loaded = 0;
        for (const s of u.segments) {
          expect(s.start).toBe(at);
          expect(s.end).toBeGreaterThan(s.start);
          if (s.fate === 'loaded') loaded += s.end - s.start;
          at = s.end;
        }
        expect(at).toBe(u.file.bytes);
        expect(loaded).toBe(u.loaded.bytes);
        expect(u.status === 'TRUNCATED').toBe(u.truncation !== undefined);
        used += u.loaded.bytes;
      }
      expect(used).toBeLessThanOrEqual(cap);
      expect(result.budgets[0]!.used).toBe(used);
    }));
  });

  test('raising the cap never loads less', async () => {
    await fc.assert(fc.property(chain, fc.integer({ min: 1, max: 150 }), fc.integer({ min: 0, max: 50 }), (texts, cap, extra) => {
      const total = (n: number) => run(build(texts, n)).totals.always.bytes;
      expect(total(cap + extra)).toBeGreaterThanOrEqual(total(cap));
    }));
  });

  test('directory listing order does not matter', () => {
    for (const [, c] of cases) {
      const { env, scenario, fs } = inMemory(c);
      const before = JSON.stringify(compile(env, codex, scenario));
      fs.reversed = true;
      expect(JSON.stringify(compile(env, codex, scenario))).toBe(before);
    }
  });
});
