import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { titleProblem } from '../scripts/commit-titles.mjs';

const script = resolve('scripts/commit-titles.mjs');

describe('titleProblem', () => {
  it.each(['fix: correct import offsets', 'feat: add grok build', 'chore: bump esbuild', 'test: cover glob classes'])('accepts %s', (title) => {
    expect(titleProblem(title)).toBeNull();
  });

  it.each([
    'Merge pull request #6 from nikitao13/claude/fix-import-offsets',
    'Merge branch main into x',
    'docs: explain it',
    'fix:no space',
    'fix: ',
    'Fix: capital type',
    'fix: Capital word',
    ' fix: leading space',
    'fix: trailing space ',
    'fix: two\nlines',
    'update the readme',
  ])('rejects %j', (title) => {
    expect(titleProblem(title)).not.toBeNull();
  });
});

describe('pre-push mode', () => {
  const dir = mkdtempSync(join(tmpdir(), 'honor-titles-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd: dir, encoding: 'utf8' }).trim();
  const commit = (title: string) => {
    writeFileSync(join(dir, 'f'), title);
    git('add', 'f');
    git('commit', '-q', '-m', title);
    return git('rev-parse', 'HEAD');
  };
  const push = (input: string) => spawnSync('node', [script, '--pre-push'], { cwd: dir, input, encoding: 'utf8' });
  const zero = '0'.repeat(40);

  it('checks only the commits being pushed to main', () => {
    git('init', '-q');
    const base = commit('Initial commit');
    const good = commit('fix: ok');
    const bad = commit('Oops not following the rules');

    expect(push(`refs/heads/x ${bad} refs/heads/x ${zero}\n`).status).toBe(0);
    expect(push(`refs/heads/x ${bad} refs/heads/main ${good}\n`).status).toBe(1);
    expect(push(`refs/heads/x ${good} refs/heads/main ${base}\n`).status).toBe(0);
    expect(push(`(delete) ${zero} refs/heads/main ${good}\n`).status).toBe(0);
    expect(push(`refs/heads/x ${bad} refs/heads/main ${zero}\n`).status).toBe(1);
    expect(push(`refs/heads/x ${good} refs/heads/main ${zero}\n`).status).toBe(1);
  });
});
