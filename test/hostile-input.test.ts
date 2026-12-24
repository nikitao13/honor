import * as fc from 'fast-check';
import ignore from 'ignore';
import picomatch from 'picomatch';
import { describe, expect, test } from 'vitest';
import { globTest, linearTest } from '../src/core/glob.ts';
import { gitignored } from '../src/core/file-index.ts';
import { readFrontmatter } from '../src/core/frontmatter.ts';
import { linearGitignore, patternTest } from '../src/core/match.ts';
import { check } from '../src/lint/check.ts';
import { loadRc, RcError } from '../src/lint/config.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], c: Partial<Case> = {}) => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo', ...c });
  return check(env, specs, { root: scenario.root, scope: scenario.scope }).diagnostics;
};
const rules = (files: Case['files']): string[] => run(files).map((d) => d.rule);
const rule = (paths: string): Case['files'] => ({ '.claude/rules/r.md': `---\npaths: ${paths}\n---\nR\n`, 'src/a.ts': '' });
const instructions = (...patterns: string[]): Case['files'] => ({ 'AGENTS.md': 'x\n', 'opencode.json': JSON.stringify({ instructions: patterns }) });

describe('files that used to stop the check', () => {
  test.each([['lists', '- '.repeat(3000)], ['quotes', '>'.repeat(20_000)]])('deeply nested %s', (_, nesting) => {
    const found = run({ 'CLAUDE.md': `${nesting} @none.md\n` });
    expect(found).toContainEqual(expect.objectContaining({ rule: 'HN405', severity: 'warning', path: 'CLAUDE.md' }));
    // What honor cannot parse is read as plain text, so a lost import still counts.
    expect(found).toContainEqual(expect.objectContaining({ rule: 'HN201', path: 'CLAUDE.md' }));
  });

  test('a deeply nested file with a comment', () => {
    expect(rules({ 'CLAUDE.md': `<!-- x -->\n\n${'- '.repeat(3000)}x\n` })).toContain('HN405');
  });

  test('a YAML alias that holds itself', () => {
    expect(() => run(rule('&a [*a]'))).not.toThrow();
    expect(() => run(rule('&a ["lib/**", *a]'))).not.toThrow();
  });

  test('a huge list in braces', () => {
    expect(rules(rule(`"{${Array.from({ length: 200_000 }, (_, i) => i).join(',')}}"`))).toContain('HN301');
  });

  test('a pattern that is too long', () => {
    const long = 'a'.repeat(70_000);
    // The other pattern still works.
    const found = run({ 'CLAUDE.md': '@none.md\n', '.claude/settings.json': JSON.stringify({ claudeMdExcludes: [long, '**/CLAUDE.md'] }) });
    expect(found).toEqual([expect.objectContaining({ rule: 'HN901', path: '.claude/settings.json', message: expect.stringContaining('so it was left out') })]);
    expect(run(instructions(`*${long}`))).toContainEqual(expect.objectContaining({ rule: 'HN901', path: 'opencode.json' }));
    const { env, scenario } = inMemory({ files: { '.honorrc.json': JSON.stringify({ ignore: [{ rule: 'HN201', path: long, reason: 'x' }] }) }, expect: [] });
    expect(() => loadRc(env.fs, scenario.root, [], [])).toThrow(RcError);
  });
});

test('a pattern with many stars', () => {
  const name = 'a'.repeat(120);
  const start = performance.now();
  expect(run({ ...instructions(`${'*a'.repeat(30)}b`), [name]: 'x\n' })).toEqual([expect.objectContaining({ rule: 'HN301' })]);
  expect(globTest(`${'*a'.repeat(30)}`)!(name)).toBe(true);
  // With picomatch, six stars took 20 seconds and thirty would never end.
  expect(performance.now() - start).toBeLessThan(2000);
});

test.each(['+(a|aa)b', '*(*a)b', '+(+(a))b', '(a|aa)+b', '[a]+[a]+[a]+b', '(a+a+a+)b', '!(*a*a*a*a)b'])('%s could backtrack without end, so it is not tried', (pattern) => {
  expect(globTest(pattern)).toBeNull();
});

test.each<[string, string, boolean]>([
  ['app/(shop)/+page*', 'app/shop/+page.md', true],
  ['+(a|b)/*.md', 'ab/x.md', true],
  ['docs/!(a).md', 'docs/b.md', true],
  ['**/{docs,rules}/**/*agent*/**/*.{md,mdc}', 'x/rules/my-agents/y/z.mdc', true],
  ['**/{docs,rules}/**/*agent*/**/*.{md,mdc}', 'x/rules/other/y/z.mdc', false],
])('%s is still matched against %s', (pattern, path, result) => {
  expect(globTest(pattern)!(path)).toBe(result);
});

test('the matcher for many stars agrees with picomatch', async () => {
  const part = fc.array(fc.constantFrom('a', 'b', '.', '*', '**', '?', '{a,b}', '{a*,.b}'), { minLength: 1, maxLength: 4 }).map((p) => p.join(''));
  const pattern = fc.array(fc.oneof(part, fc.constant('**')), { minLength: 1, maxLength: 4 }).map((p) => p.join('/'));
  const name = fc.array(fc.constantFrom('a', 'b', '.'), { minLength: 1, maxLength: 4 }).map((p) => p.join('')).filter((n) => n !== '.' && n !== '..');
  const path = fc.tuple(fc.constantFrom('', '/'), fc.array(name, { minLength: 1, maxLength: 4 })).map(([top, names]) => top + names.join('/'));
  await fc.assert(fc.property(pattern, path, (glob, at) => {
    // Fewer stars are left to picomatch itself.
    fc.pre((glob.match(/\*+/g)?.length ?? 0) > 2);
    const own = linearTest(glob);
    fc.pre(own !== null);
    expect(own!(at), `${glob} on ${at}`).toBe(picomatch(glob, { dot: true, windows: false })(at));
  }), { numRuns: 5000, maxSkipsPerRun: 1000 });
});

// The random test above finds this one only now and then.
test('**/*.* wants something after the dot, as in picomatch', () => {
  for (const path of ['x/a.', 'a.', 'x/a.b', 'x/.b', 'x/a', 'x/a..']) {
    expect(globTest('**/*.*')!(path), path).toBe(picomatch('**/*.*', { dot: true, windows: false })(path));
  }
});

describe('many ** in patterns that follow .gitignore rules', () => {
  const deep = `${'a/'.repeat(200)}f`;
  const within = (ms: number, work: () => void): void => {
    const start = performance.now();
    work();
    expect(performance.now() - start).toBeLessThan(ms);
  };

  // The library took 10 seconds for four of them.
  test('in a rule', () => within(500, () => {
    expect(patternTest([`${'**/a/'.repeat(8)}b`])(deep)).toBe(false);
    expect(patternTest([`${'**/a/'.repeat(8)}f`])(deep)).toBe(true);
  }));

  test('in a .gitignore', () => within(500, () => {
    const { env, scenario } = inMemory({ files: { '.gitignore': `${'**/a/'.repeat(8)}b\n*.log\n!keep.log\n` }, expect: [] });
    const { file } = gitignored(env.fs, scenario.root);
    expect([deep, `${deep}.log`, 'a/keep.log'].map(file)).toEqual([false, true, false]);
  }));

  test('give what the library gives', async () => {
    const part = fc.array(fc.constantFrom('a', 'B', '.', '*', '**', '?', '[ab]', '[!a]', '\\*', ' '), { minLength: 1, maxLength: 3 }).map((p) => p.join(''));
    const pattern = fc.tuple(fc.constantFrom('', '', '!', '/', '!/'), fc.array(fc.oneof(part, fc.constant('**')), { minLength: 1, maxLength: 5 }), fc.constantFrom('', '', '/'))
      .map(([start, parts, end]) => start + parts.join('/') + end);
    const name = fc.array(fc.constantFrom('a', 'b', '.', '*'), { minLength: 1, maxLength: 3 }).map((p) => p.join('')).filter((n) => n !== '.' && n !== '..');
    const path = fc.tuple(fc.array(name, { minLength: 1, maxLength: 5 }), fc.constantFrom('', '/')).map(([names, end]) => names.join('/') + end);
    await fc.assert(fc.property(fc.array(pattern, { minLength: 1, maxLength: 4 }), path, fc.boolean(), (lines, at, ignorecase) => {
      const { ignored, unignored } = ignore({ ignorecase }).add(lines).test(at);
      expect(linearGitignore(lines, ignorecase).test(at), `${JSON.stringify(lines)} on ${at}`).toEqual({ ignored, unignored });
    }), { numRuns: 5000 });
  });
});

describe('patterns that lead out of the repo', () => {
  const files = { ...instructions('../**/*.md', '/**/*.md', '/etc/**'), 'docs/a.md': 'x\n' };

  test('list nothing outside it in repo scope', () => {
    const { env, scenario } = inMemory({ files, home: { 'secret/a.md': 'x\n' }, expect: [], scope: 'repo' });
    const listed: string[] = [];
    const fs = { ...env.fs, stat: env.fs.stat.bind(env.fs), readFile: env.fs.readFile.bind(env.fs), realpath: env.fs.realpath.bind(env.fs), readdir: (p: string) => { listed.push(p); return env.fs.readdir(p); } };
    check({ ...env, fs }, specs, { root: scenario.root, scope: 'repo' });
    expect(listed.filter((p) => p !== scenario.root && !p.startsWith(`${scenario.root}/`))).toEqual([]);
  });

  test('still find what they match inside it', () => {
    const { env, scenario } = inMemory({ files, expect: [], scope: 'repo' });
    const opencode = check(env, specs, { root: scenario.root, scope: 'repo' }).atStart.find((r) => r.spec.id === 'opencode')!;
    expect(opencode.result.units.filter((u) => u.status === 'LOADED').map((u) => u.path)).toEqual(['AGENTS.md', 'docs/a.md']);
  });
});

test('blank lines after an opening marker do not take quadratic time', () => {
  const time = (lines: number): number => {
    const text = `---\n${'\n'.repeat(lines)}x\n`;
    return Math.min(...[1, 2, 3].map(() => { const start = performance.now(); readFrontmatter(text); return performance.now() - start; }));
  };
  expect(time(200_000)).toBeLessThan(500);
  expect(readFrontmatter('---\n\n\n  \npaths: a\n---\nx').fields).toEqual({ paths: 'a' });
});

test('many folders with instructions', () => {
  const seconds = (n: number): number => {
    const files = Object.fromEntries(Array.from({ length: n }, (_, i) => [`p${i}/AGENTS.md`, `rule ${i}\n`]));
    const { env, scenario } = inMemory({ files, expect: [], scope: 'repo' });
    // The in-memory disk is slow to list, so listings are made once.
    const lists = new Map<string, ReturnType<typeof env.fs.readdir>>([[scenario.root, env.fs.readdir(scenario.root)]]);
    for (let i = 0; i < n; i++) lists.set(`${scenario.root}/p${i}`, [{ name: 'AGENTS.md', kind: 'file' }]);
    const fs = { stat: env.fs.stat.bind(env.fs), readFile: env.fs.readFile.bind(env.fs), realpath: env.fs.realpath.bind(env.fs), readdir: (p: string) => lists.get(p) ?? [] };
    const start = performance.now();
    check({ ...env, fs }, specs, { root: scenario.root, scope: 'repo' });
    return (performance.now() - start) / 1000;
  };
  expect(seconds(1000)).toBeLessThan(5);
}, 60_000);
