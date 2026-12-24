import type { ReadOnlyFs } from './types.ts';

/**
 * On a disk that ignores case, a path can keep the spelling it was asked for. Gives the spelling that the folder
 * lists, so that two spellings of one file compare equal. Two files that differ only by case keep their own names.
 */
export function spelled(fs: ReadOnlyFs, path: string): string {
  const at = path.lastIndexOf('/');
  if (at <= 0) return path;
  const base = path.slice(at + 1);
  try {
    const names = fs.readdir(path.slice(0, at)).map((e) => e.name);
    if (names.includes(base)) return path;
    const same = names.filter((n) => n.toLowerCase() === base.toLowerCase());
    return same.length === 1 ? `${path.slice(0, at)}/${same[0]}` : path;
  } catch {
    return path;
  }
}
