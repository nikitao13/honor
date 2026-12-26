import { ancestors, basename, join, parent } from './paths.ts';
import type { Environment, ReadOnlyFs } from './types.ts';

export interface Checkout {
  root: string;
  /** Main checkout for a linked worktree. Null when the `.git` pointer cannot be verified. */
  trustRoot: string | null;
}

function readTrimmed(fs: ReadOnlyFs, path: string): string | null {
  try {
    return fs.stat(path) === 'file' ? new TextDecoder().decode(fs.readFile(path)).trim() || null : null;
  } catch {
    return null;
  }
}

/** Nearest `.git` that is a file, or a directory containing HEAD. */
export function findCheckout(env: Environment, dir: string): Checkout | null {
  const { fs } = env;
  for (const root of ancestors(dir)) {
    const kind = fs.stat(join(root, '.git'));
    if (kind === 'dir' && fs.stat(join(root, '.git/HEAD')) !== null) return { root, trustRoot: root };
    if (kind === 'file') return { root, trustRoot: worktreeMain(env, root) };
  }
  return null;
}

/** A worktree is trusted through its main checkout only if both point at each other. */
function worktreeMain(env: Environment, root: string): string | null {
  const { fs } = env;
  const native = (text: string) => (env.platform === 'win32' ? text.replaceAll('\\', '/') : text);
  const pointer = (path: string): string | null => {
    const text = readTrimmed(fs, path);
    const target = text?.startsWith('gitdir:') ? text.slice('gitdir:'.length).trim() : '';
    return target ? join(parent(path)!, native(target)) : null;
  };
  try {
    const gitDir = pointer(join(root, '.git'));
    if (!gitDir || fs.stat(gitDir) !== 'dir') return null;
    const realGitDir = fs.realpath(gitDir);
    const worktrees = parent(realGitDir);
    const common = worktrees && basename(worktrees) === 'worktrees' ? parent(worktrees) : null;
    const back = readTrimmed(fs, join(realGitDir, 'gitdir'));
    const commonLink = readTrimmed(fs, join(realGitDir, 'commondir'));
    if (!common || !back || !commonLink) return null;
    const registered = join(realGitDir, native(back));
    if (basename(registered) !== '.git') return null;
    if (fs.realpath(parent(registered)!) !== fs.realpath(root)) return null;
    if (fs.realpath(join(realGitDir, native(commonLink))) !== common) return null;

    const main = join(gitDir, '../../..');
    const mainGit = join(main, '.git');
    const mainGitDir = fs.stat(mainGit) === 'dir' ? mainGit : pointer(mainGit);
    return mainGitDir && fs.realpath(mainGitDir) === common ? main : null;
  } catch {
    return null;
  }
}

/**
 * Tells whether a folder below `root` is a linked worktree of the repo that `root` belongs to. It is another checkout of
 * the same files, so a scan of the whole repo leaves it out.
 */
export function sameRepoWorktrees(env: Environment, root: string): (dir: string) => boolean {
  const real = (path: string): string | null => {
    try {
      return env.fs.realpath(path);
    } catch {
      return null;
    }
  };
  let own: string | null | undefined;
  return (dir) => {
    if (env.fs.stat(join(dir, '.git')) !== 'file') return false;
    const main = worktreeMain(env, dir);
    if (main === null) return false;
    if (own === undefined) {
      const trusted = findCheckout(env, root)?.trustRoot;
      own = trusted ? real(trusted) : null;
    }
    return own !== null && real(main) === own;
  };
}

/** Spellings of a directory a config file may use as its key, resolved path first. */
export function trustKeys(env: Environment, dir: string): string[] {
  const spell = (path: string) => (env.platform === 'win32' ? path.replaceAll('/', '\\').toLowerCase() : path);
  let real = dir;
  try {
    real = env.fs.realpath(dir);
  } catch { /* keep the given spelling */ }
  return [...new Set([spell(real), spell(dir)])];
}
