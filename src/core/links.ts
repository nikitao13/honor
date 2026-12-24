import { basename, isOutside, join, parent, relative } from './paths.ts';
import type { ReadOnlyFs } from './types.ts';

/**
 * Where a path leads when it, or a folder on the way to it below one of `tops`, is a link. The path itself when none is.
 * A `top` can be reached through a link too, as with /var on macOS; that changes nothing, and the answer keeps its spelling.
 */
export function follow(fs: ReadOnlyFs, tops: (string | null)[], path: string): string {
  const real = (at: string): string => {
    try {
      return fs.realpath(at);
    } catch {
      return at;
    }
  };
  const to = real(path);
  const known = tops.flatMap((top) => (top === null ? [] : [{ top, realTop: real(top) }]));
  const above = known.find(({ top }) => !isOutside(relative(top, path)));
  const unlinked = above ? join(above.realTop, relative(above.top, path)) : join(real(parent(path) ?? path), basename(path));
  if (to.toLowerCase() === unlinked.toLowerCase()) return path;
  const holds = known.find(({ realTop }) => !isOutside(relative(realTop, to)));
  return holds ? join(holds.top, relative(holds.realTop, to)) : to;
}
