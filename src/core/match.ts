import ignore from 'ignore';

/**
 * Tests paths, given relative to the folder the patterns start from, as .gitignore does. With `anchored`, a pattern
 * without a slash matches only files directly in that folder, where .gitignore looks for it at any depth.
 */
export function patternTest(patterns: string[], { anchored = false, ignorecase = true } = {}): (path: string) => boolean {
  const make = (some: string[]) => ignore({ ignorecase }).add(some);
  const all = make(patterns);
  if (!anchored) return (path) => all.ignores(path);
  const deep = make(patterns.filter((p) => p.includes('/')).map((p) => p.replace(/^[^/!]+\/$/, '/$&')));
  return (path) => (path.includes('/') ? deep : all).ignores(path);
}
