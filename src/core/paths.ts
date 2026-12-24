/** Helpers for absolute paths that use '/' on every platform. */

const ROOT = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/;

const rootOf = (path: string): string => ROOT.exec(path)?.[0] ?? '';

/** Resolves `path` against `dir`. An absolute `path` wins. */
export function join(dir: string, path: string): string {
  const full = rootOf(path) ? path : `${dir}/${path}`;
  const root = rootOf(full);
  const parts: string[] = [];
  for (const part of full.slice(root.length).split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '' && part !== '.') parts.push(part);
  }
  if (parts.length === 0) return root;
  return (root.endsWith('/') ? root : `${root}/`) + parts.join('/');
}

/** Null at the filesystem root. */
export function parent(path: string): string | null {
  const root = rootOf(path);
  if (path === root) return null;
  const up = path.slice(0, path.lastIndexOf('/'));
  return up.length < root.length ? root : up;
}

export const basename = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/** The directory itself, then each parent up to the filesystem root. */
export function ancestors(dir: string): string[] {
  const out: string[] = [];
  for (let at: string | null = dir; at !== null; at = parent(at)) out.push(at);
  return out;
}

/** '' when equal; starts with '..' when `path` is outside `from`. */
export function relative(from: string, path: string): string {
  const a = from.split('/').filter(Boolean);
  const b = path.split('/').filter(Boolean);
  let shared = 0;
  while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared++;
  return [...a.slice(shared).map(() => '..'), ...b.slice(shared)].join('/');
}

export const isOutside = (relativePath: string): boolean => relativePath === '..' || relativePath.startsWith('../');

/** Sorts by code unit, so the result does not depend on the locale. */
export const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
