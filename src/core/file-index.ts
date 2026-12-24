import { byCodeUnit, join } from './paths.ts';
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
}

/** What many compiles of one repo can share, so that they do not walk it again. The disk must not change in between. */
export interface Shared {
  /** Of everything below `scenario.root`. */
  index: FileIndex;
  /** By folder and pattern. */
  globs: Map<string, { files: string[]; unlisted: string[] }>;
}

export const share = (index: FileIndex): Shared => ({ index, globs: new Map() });

/** One walk of the repo. Linked directories are not followed. */
export function indexFiles(fs: ReadOnlyFs, root: string): FileIndex {
  const holders = new Map<string, string[]>();
  const index: FileIndex = { dirs: [], files: [], brokenLinks: [], holders, unlisted: [] };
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
        if (!SKIP_DIRS.has(name)) pending.push(path);
      } else if (kind === 'file') {
        index.files.push(path);
      } else if (kind === 'link') {
        const target = fs.stat(join(root, path));
        if (target === null) index.brokenLinks.push(path);
        else if (target === 'file') index.files.push(path);
      }
    }
  }
  for (const list of [index.dirs, index.files, index.brokenLinks]) list.sort(byCodeUnit);
  return index;
}
