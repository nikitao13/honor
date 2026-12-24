import { absolutePath } from '../core/compile.ts';
import { frontmatterEnd } from '../core/frontmatter.ts';
import { findImports } from '../core/markdown.ts';
import { isOutside, join, parent, relative } from '../core/paths.ts';
import { decode } from '../core/text.ts';
import type { ContextUnit, Fact, FactId, Slot, ToolSpec } from '../core/types.ts';
import type { Repo, Run } from './types.ts';

export const factsOf = (spec: ToolSpec, ids: FactId[]): Fact[] => ids.flatMap((id) => spec.facts[id] ?? []);

export const onDisk = (repo: Repo, run: Run, path: string): string => absolutePath(repo.env, run.spec, run.scenario, path);

/** Null when the file cannot be read. */
export function textAt(repo: Repo, absolute: string): string | null {
  try {
    return decode(repo.env.fs.readFile(absolute)).replace(/^\ufeff/, '');
  } catch {
    return null;
  }
}

export const inRepo = (repo: Repo, absolute: string): boolean => !isOutside(relative(repo.root, absolute));

/** Units are named after the slot that found them. */
export const slotOf = (spec: ToolSpec, unit: ContextUnit): Slot | undefined =>
  [...spec.slots, ...spec.user].find((slot) => unit.id.startsWith(`${slot.id}:`));

export interface Ref { written: string; line: number; to: string }

/** Every `@path` in the body of a file, with the file it points at. */
export function refsIn(repo: Repo, absolute: string): Ref[] {
  const text = textAt(repo, absolute);
  if (text === null) return [];
  const body = frontmatterEnd(text);
  const home = repo.scope === 'all' ? repo.env.home : null;
  // Line numbers for many references in one pass over the text, not a split of everything before each one.
  const breaks: number[] = [];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) breaks.push(i);
  const lineOf = (offset: number): number => {
    let low = 0;
    let high = breaks.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (breaks[middle]! < offset) low = middle + 1;
      else high = middle;
    }
    return low + 1;
  };
  return findImports(text.slice(body)).flatMap(({ path, offset }): Ref[] => {
    const inHome = path.startsWith('~/');
    if (path.includes('\\') || (inHome && home === null)) return [];
    const to = inHome ? join(home!, path.slice(2)) : join(parent(absolute)!, path);
    return [{ written: `@${path}`, line: lineOf(body + offset), to }];
  });
}
