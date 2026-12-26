import { describe, expect, test } from 'vitest';
import { check } from '../src/lint/check.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

const run = (files: Case['files'], more: Partial<Case> = {}) => {
  const { env, scenario } = inMemory({ files, expect: [], scope: 'repo', ...more });
  return check(env, specs.filter((s) => s.id === 'antigravity'), { root: scenario.root, scope: scenario.scope }).diagnostics;
};
const rule = (frontmatter: string) => run({ '.agents/rules/r.md': `---\n${frontmatter}\n---\nR\n`, 'a.ts': '' });

describe('triggers', () => {
  test.each(['trigger: always_on', 'trigger: manual', 'trigger: model_decision\ndescription: about databases'])('%s is fine', (text) => {
    expect(rule(text)).toEqual([]);
  });
  test('a rule without one is lost', () => {
    expect(rule('description: x')).toMatchObject([{ rule: 'HN305', severity: 'warning', loss: true, path: '.agents/rules/r.md', message: expect.stringContaining('no trigger') }]);
    expect(run({ '.agents/rules/r.md': 'R\n' })).toMatchObject([{ rule: 'HN305', loss: true, next: expect.stringContaining('trigger: always_on') }]);
  });
  test('a value that means nothing is named, with its line', () => {
    expect(rule('description: x\ntrigger: alwaysOn')).toMatchObject([{ rule: 'HN305', line: 3, message: expect.stringContaining('alwaysOn') }]);
  });
  test('alwaysApply belongs to another tool', () => {
    expect(rule('alwaysApply: true')).toMatchObject([{ rule: 'HN303', loss: true, message: expect.stringContaining('alwaysApply') }]);
  });
  test('a list of globs loses the rule', () => {
    expect(rule('trigger: always_on\nglobs: ["a", "b"]')).toMatchObject([{ rule: 'HN302', line: 3, loss: true, message: expect.stringContaining('globs') }]);
  });
  test('frontmatter that cannot be parsed', () => {
    expect(rule('trigger: always_on\ntrigger: always_on')).toMatchObject([{ rule: 'HN302', loss: true }]);
  });
  test('trigger: glob is a warning, since the docs promise more than was seen', () => {
    expect(rule('trigger: glob\nglobs: "**/*.ts"')).toMatchObject([{ rule: 'HN305', severity: 'warning', loss: true, message: expect.stringContaining('glob') }]);
  });
  test('a choice left to the model needs a description', () => {
    expect(rule('trigger: model_decision')).toMatchObject([{ rule: 'HN305', severity: 'info', loss: false }]);
  });
  test('one finding for each rule, however many folders the tool can start in', () => {
    expect(run({ '.agents/rules/r.md': 'R\n', 'a/AGENTS.md': 'A\n', 'b/AGENTS.md': 'B\n' }).filter((d) => d.rule === 'HN305')).toHaveLength(1);
  });
});

describe('sizes', () => {
  test('a cut file is an error', () => {
    expect(run({ 'AGENTS.md': { fill: 30000 } })).toContainEqual(expect.objectContaining({ rule: 'HN101', severity: 'error', message: expect.stringContaining('lost') }));
  });
  test('the advice for a cut file is a size to stay under, not the size of the file', () => {
    const one = (files: Case['files']) => run(files).find((d) => d.rule === 'HN101')!;
    expect(one({ 'AGENTS.md': { fill: 30000 } }).next).toContain('under 24,000 B');
    expect(one({ 'AGENTS.md': { repeat: 'x', times: 28000 } })).toMatchObject({ message: expect.stringContaining('first line'), next: expect.stringContaining('shorter lines') });
  });
  test('a file that only leaves its path is an error in tokens, and names no setting', () => {
    const [found] = run({ 'AGENTS.md': { fill: 22000 }, 'GEMINI.md': { fill: 23000 }, '.agents/AGENTS.md': { fill: 21000 } }).filter((d) => d.rule === 'HN102');
    expect(found).toMatchObject({ severity: 'error', path: 'GEMINI.md', message: expect.stringMatching(/only its path/) });
    expect(JSON.stringify(found)).toContain('20,000 token');
    expect(found!.next).not.toContain('raise');
  });
  test('close to the shared budget', () => {
    expect(run({ 'AGENTS.md': { fill: 20000 }, 'GEMINI.md': { fill: 19000 }, '.agents/AGENTS.md': { fill: 18000 } })).toContainEqual(
      expect.objectContaining({ rule: 'HN103', path: 'AGENTS.md', message: expect.stringContaining('20,000 token') }));
  });
});

describe('imports', () => {
  const one = (text: string, more: Case['files'] = {}) => run({ 'docs/AGENTS.md': text, 'docs/i.md': 'I\n', ...more }).filter((d) => d.rule.startsWith('HN2'));
  test('one with a label loads', () => {
    expect(one('@[guide](i.md)\n')).toEqual([]);
  });
  test('a plain one stays text, and the finding says how to write it', () => {
    expect(one('Read\n\n@i.md\n')).toMatchObject([{ rule: 'HN205', line: 3, next: expect.stringContaining('@[i.md](i.md)') }]);
  });
  test('missing, outside and too deep', () => {
    expect(one('A\n@[x](none.md)\n')).toMatchObject([{ rule: 'HN201', severity: 'error', loss: true, line: 2, path: 'docs/AGENTS.md', message: expect.stringContaining('docs/none.md') }]);
    expect(one('@[x](../../o.md)\n')).toMatchObject([{ rule: 'HN201', message: expect.stringContaining('outside the repo') }]);
    expect(one('@[x](i.md)\n', { 'docs/i.md': '@[y](j.md)\n', 'docs/j.md': 'J\n' })).toMatchObject([{ rule: 'HN202', path: 'docs/i.md', line: 1 }]);
  });
});

describe('links that leave the repo', () => {
  const home = { 'o.md': '---\ntrigger: always_on\n---\nX\n' };
  test('a rule never loads', () => {
    expect(run({ '.agents/rules/x.md': { link: '../../../home/o.md' } }, { home })).toMatchObject([
      { rule: 'HN406', loss: true, path: '.agents/rules/x.md', message: expect.stringContaining('outside the repo') },
    ]);
  });
  test('an import through one stays text', () => {
    expect(run({ 'AGENTS.md': '@[l](l.md)\n', 'l.md': { link: '../home/o.md' } }, { home })).toMatchObject([
      { rule: 'HN201', loss: true, path: 'AGENTS.md', message: expect.stringContaining('l.md links to a file outside the repo') },
    ]);
  });
});

describe('hostile files', () => {
  const quick = (files: Case['files']): number => {
    const start = performance.now();
    run(files);
    return performance.now() - start;
  };
  test.each([
    ['labels that never close', { 'AGENTS.md': { repeat: '@[', times: 300_000 } }],
    ['paths that never close', { 'AGENTS.md': { repeat: '@[a](', times: 200_000 } }],
    ['a large file imported many times', { 'AGENTS.md': { repeat: '@[a](i.md)', times: 20_000 }, 'i.md': { repeat: '@[b](j.md) text\n', times: 20_000 }, 'j.md': 'J' }],
    ['blank lines before frontmatter that never ends', { '.agents/rules/r.md': { repeat: '\n', times: 300_000, then: '---\ntrigger: always_on\n' } }],
  ] as [string, Case['files']][])('%s', (_, files) => {
    expect(quick(files)).toBeLessThan(3000);
  }, 20_000);
});
