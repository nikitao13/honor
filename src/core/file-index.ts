import { gitignoreRules, type IgnoreRules } from './match.ts';
import { byCodeUnit, isOutside, join } from './paths.ts';
import { decode } from './text.ts';
import type { ReadOnlyFs } from './types.ts';

/** Never searched for instruction files or for files that a pattern could match. */
export const SKIP_DIRS: ReadonlySet<string> = new Set(['.git', 'node_modules']);

/** Paths relative to the root, sorted. The root itself is '.'. */
export interface FileIndex {
  dirs: string[];
  files: string[];
  brokenLinks: string[];
  /** Folders by the names of what is directly in them, in lower case. */
  holders: ReadonlyMap<string, string[]>;
  /** Folders whose content could not be listed. */
  unlisted: string[];
  /** Linked worktrees of the repo, which were not walked. */
  worktrees: string[];
}

/** What many compiles of one repo can share, so that they do not walk it again. The disk must not change in between. */
export interface Shared {
  /** Of everything below `scenario.root`. */
  index: FileIndex;
  /** By folder and pattern. */
  globs: Map<string, { files: string[]; unlisted: string[] }>;
  /** Whether a fresh checkout lacks a file, given relative to the root. */
  notInCheckout: (path: string) => boolean;
}

export const share = (index: FileIndex, notInCheckout: Shared['notInCheckout'] = () => false): Shared => ({ index, globs: new Map(), notInCheckout });

/**
 * Whether a .gitignore of the repo leaves out a folder or a file, given relative to the root, or a folder above it. Such a
 * path is not in a fresh checkout, unless it was added by force, which honor cannot see. Asks only for listings, which a walk
 * of the repo needs anyway.
 */
export function gitignored(fs: ReadOnlyFs, root: string): { folder: (dir: string) => boolean; file: (path: string) => boolean } {
  const rules = new Map<string, IgnoreRules | null>();
  const rulesIn = (dir: string): IgnoreRules | null => {
    let found = rules.get(dir);
    if (found === undefined) {
      found = null;
      const path = join(root, dir ? `${dir}/.gitignore` : '.gitignore');
      try {
        if (fs.readdir(join(root, dir)).some((e) => e.name === '.gitignore')) found = gitignoreRules(decode(fs.readFile(path)).replace(/^\ufeff/, ''));
      } catch { /* cannot be read, so it leaves nothing out */ }
      rules.set(dir, found);
    }
    return found;
  };
  const known = new Map<string, boolean>();
  /** `end` is a slash for a folder, since some patterns match only those. */
  const ignored = (dir: string, end: '/' | ''): boolean => {
    const answer = known.get(dir + end);
    if (answer !== undefined) return answer;
    const parts = dir.split('/');
    let out = parts.length > 1 && ignored(parts.slice(0, -1).join('/'), '/');
    // The .gitignore nearest to the path has the last word, but cannot bring back what is in an ignored folder.
    for (let up = 0; !out && up < parts.length; up++) {
      const above = parts.slice(0, parts.length - 1 - up).join('/');
      const { ignored: yes, unignored: no } = rulesIn(above)?.test(`${parts.slice(parts.length - 1 - up).join('/')}${end}`) ?? { ignored: false, unignored: false };
      if (no) break;
      out = yes;
    }
    known.set(dir + end, out);
    return out;
  };
  const inside = (path: string): boolean => path !== '' && path !== '.' && !isOutside(path);
  return { folder: (dir) => inside(dir) && ignored(dir, '/'), file: (path) => inside(path) && ignored(path, '') };
}

/** One walk of the repo. Linked directories are not followed, and neither are linked worktrees or folders that `skip` rules out. */
export function indexFiles(
  fs: ReadOnlyFs,
  root: string,
  skip: (path: string) => boolean = () => false,
  worktree: (path: string) => boolean = () => false,
): FileIndex {
  const holders = new Map<string, string[]>();
  const index: FileIndex = { dirs: [], files: [], brokenLinks: [], holders, unlisted: [], worktrees: [] };
  const pending = [''];
  for (let dir = pending.pop(); dir !== undefined; dir = pending.pop()) {
    index.dirs.push(dir || '.');
    let entries: ReturnType<ReadOnlyFs['readdir']>;
    try {
      entries = fs.readdir(join(root, dir));
    } catch {
      index.unlisted.push(dir || '.');
      continue;
    }
    for (const { name, kind } of entries) {
      const path = dir ? `${dir}/${name}` : name;
      const lower = name.toLowerCase();
      const holding = holders.get(lower);
      if (!holding) holders.set(lower, [dir || '.']);
      else if (holding.at(-1) !== (dir || '.')) holding.push(dir || '.');
      if (kind === 'dir') {
        if (SKIP_DIRS.has(name)) continue;
        if (worktree(path)) index.worktrees.push(path);
        else if (!skip(path)) pending.push(path);
      } else if (kind === 'file') {
        index.files.push(path);
      } else if (kind === 'link') {
        const target = fs.stat(join(root, path));
        if (target === null) index.brokenLinks.push(path);
        else if (target === 'file') index.files.push(path);
      }
    }
  }
  for (const list of [index.dirs, index.files, index.brokenLinks, index.worktrees]) list.sort(byCodeUnit);
  return index;
}
