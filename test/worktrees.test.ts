import { describe, expect, test } from 'vitest';
import { main } from '../src/cli/main.ts';
import { compile } from '../src/core/compile.ts';
import { indexFiles, share } from '../src/core/file-index.ts';
import { check } from '../src/lint/check.ts';
import { claude } from '../src/specs/claude.ts';
import { opencode } from '../src/specs/opencode.ts';
import { pi } from '../src/specs/pi.ts';
import { specs } from '../src/specs/index.ts';
import { type Case, inMemory } from './harness.ts';

/** A linked worktree of the repo at its root, in `dir`. */
const linked = (dir: string, name: string): Case['files'] => ({
  [`.git/worktrees/${name}/HEAD`]: `ref: refs/heads/${name}\n`,
  [`.git/worktrees/${name}/commondir`]: '../..\n',
  [`.git/worktrees/${name}/gitdir`]: `{{repo:${dir}/.git}}\n`,
  [`${dir}/.git`]: `gitdir: {{repo:.git/worktrees/${name}}}\n`,
  [`${dir}/AGENTS.md`]: `${name}\n`,
  [`${dir}/pkg/AGENTS.md`]: `${name} pkg <!-- hidden -->\n`,
});

const files: Case['files'] = {
  'AGENTS.md': 'MAIN\n',
  'app/AGENTS.md': 'APP\n',
  ...linked('.claude/worktrees/w1', 'w1'),
  ...linked('wt/w2', 'w2'),
};
const repo = (more: Partial<Case> = {}) => inMemory({ files, expect: [], ...more });
const note = (dirs: string) => `Linked git worktrees were not searched: ${dirs}. Run honor inside one, or pass it as --cwd.`;

describe('a scan of the whole repo', () => {
  test('leaves linked worktrees out of what each tool lists, and says so', () => {
    const c = repo();
    for (const spec of specs) {
      const result = compile(c.env, spec, c.scenario);
      expect(result.units.map((u) => u.path).filter((p) => p.includes('w1') || p.includes('w2')), spec.id).toEqual([]);
      expect(result.units.map((u) => u.path), spec.id).toContain('app/AGENTS.md');
      // Claude Code never looks in .claude/worktrees, so there is nothing to say about it.
      expect(result.notes, spec.id).toContain(note(spec.id === 'claude' ? 'wt/w2' : '.claude/worktrees/w1, wt/w2'));
      expect(compile(c.env, spec, c.scenario, undefined, share(indexFiles(c.fs, c.scenario.root))), spec.id).toEqual(result);
    }
  });

  test('keeps them out of the check', () => {
    const c = repo();
    const result = check(c.env, specs, { root: c.scenario.root, scope: 'repo' });
    expect(result.launchDirs).toEqual(['.', 'app']);
    expect(result.diagnostics.filter((d) => d.path.includes('w1') || d.path.includes('w2'))).toEqual([]);
    expect(result.notes).toContain(note('.claude/worktrees/w1, wt/w2'));
  });

  test('keeps them out of --diff', () => {
    const c = repo();
    let out = '';
    main(['--diff', 'claude,pi', '--scope', 'all'], { ...c.env, cwd: c.scenario.root, tty: false, out: (text) => { out += text; }, err: () => {} });
    expect(out).toContain('app/AGENTS.md');
    expect(out).not.toContain('w1/AGENTS.md');
    expect(out).not.toContain('w2/AGENTS.md');
  });

  test('still shows a file of a worktree that a config pattern loads', () => {
    const c = repo({ files: { ...files, 'opencode.json': '{"instructions":["wt/**/AGENTS.md"]}' } });
    expect(compile(c.env, opencode, c.scenario).units.filter((u) => u.status === 'LOADED').map((u) => u.path)).toContain('wt/w2/AGENTS.md');
  });
});

describe('a worktree that is asked for', () => {
  test('is read when the tool starts in it', () => {
    const c = repo({ cwd: 'wt/w2' });
    const paths = compile(c.env, pi, c.scenario).units.map((u) => u.path);
    expect(paths).toContain('wt/w2/AGENTS.md');
    expect(paths).toContain('wt/w2/pkg/AGENTS.md');
  });

  test('is read when a target points into it', () => {
    for (const [spec, dir] of [[claude, 'wt/w2'], [opencode, '.claude/worktrees/w1']] as const) {
      const c = repo({ target: `${dir}/pkg/AGENTS.md` });
      const paths = compile(c.env, spec, c.scenario).units.filter((u) => u.status === 'LOADED').map((u) => u.path);
      expect(paths, spec.id).toContain(`${dir}/pkg/AGENTS.md`);
    }
  });

  test('is checked when the check starts in it', () => {
    for (const dir of ['wt/w2', '.claude/worktrees/w1/pkg']) {
      const c = repo();
      const result = check(c.env, specs, { root: c.scenario.root, scope: 'repo', launchDir: `${c.scenario.root}/${dir}` });
      expect(result.atStart.find((r) => r.spec === pi)!.result.units.map((u) => u.path), dir).toContain(`${dir}/AGENTS.md`);
      // The check has always left findings in .claude/worktrees out when Claude Code is one of the tools.
      if (dir === 'wt/w2') expect(result.diagnostics.map((d) => d.path)).toContain(`${dir}/pkg/AGENTS.md`);
    }
  });
});

test('a folder with a .git file that is not a linked worktree of this repo is searched', () => {
  const c = repo({
    files: {
      'AGENTS.md': 'MAIN\n',
      // A submodule.
      '.git/modules/sub/HEAD': 'ref: refs/heads/main\n',
      'sub/.git': 'gitdir: ../.git/modules/sub\n',
      'sub/AGENTS.md': 'S\n',
      // A pointer that nothing points back to.
      'stale/.git': 'gitdir: {{repo:.git/worktrees/gone}}\n',
      'stale/AGENTS.md': 'T\n',
      // A worktree of another repo.
      'other/.git/HEAD': 'ref: refs/heads/main\n',
      'other/.git/worktrees/o/HEAD': 'ref: refs/heads/o\n',
      'other/.git/worktrees/o/commondir': '../..\n',
      'other/.git/worktrees/o/gitdir': '{{repo:theirs/.git}}\n',
      'theirs/.git': 'gitdir: {{repo:other/.git/worktrees/o}}\n',
      'theirs/AGENTS.md': 'O\n',
    },
  });
  const result = compile(c.env, pi, c.scenario);
  expect(result.units.map((u) => u.path)).toEqual(['AGENTS.md', 'stale/AGENTS.md', 'sub/AGENTS.md', 'theirs/AGENTS.md']);
  expect(result.notes.join()).not.toContain('worktrees');
});
