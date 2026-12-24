import { absolutePath } from '../core/compile.ts';
import { frontmatterEnd } from '../core/frontmatter.ts';
import { findImports } from '../core/markdown.ts';
import { follow } from '../core/links.ts';
import { isOutside, join, parent, relative } from '../core/paths.ts';
import { spelled } from '../core/spelling.ts';
import { decode, lineFinder } from '../core/text.ts';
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

/**
 * What a link points at when git wrote it out as a file that holds only the path, as it does on Windows unless links are
 * switched on. Null for any other file.
 */
export function linkAsText(repo: Repo, absolute: string): string | null {
  const text = textAt(repo, absolute);
  if (text === null || text === '' || text.length > 1024 || /[\r\n]/.test(text)) return null;
  const target = join(parent(absolute)!, text);
  return target !== absolute && inRepo(repo, target) && repo.env.fs.stat(target) === 'file' ? text : null;
}

/** Units are named after the slot that found them. */
export const slotOf = (spec: ToolSpec, unit: ContextUnit): Slot | undefined =>
  [...spec.slots, ...spec.user].find((slot) => unit.id.startsWith(`${slot.id}:`));

export interface Ref {
  written: string;
  line: number;
  to: string;
  /** Nothing but references and a list marker is on its line, so it is no word in a sentence. */
  alone: boolean;
}

const LONGEST_LINE = 1000;

/** Asks about a line once, however many references are on it. */
function aloneFinder(text: string): (line: number, offset: number) => boolean {
  let last = { line: 0, alone: false };
  return (line, offset) => {
    if (line === last.line) return last.alone;
    const start = text.lastIndexOf('\n', offset - 1) + 1;
    const end = text.indexOf('\n', offset);
    const whole = text.slice(start, end < 0 ? undefined : end);
    const words = whole.length > LONGEST_LINE ? [] : whole.replace(/^[\s>]*(?:[-*+]|\d+[.)])?\s/, '').trim().replaceAll('\\ ', '_').split(/\s+/);
    last = { line, alone: words.length > 0 && words.every((word) => word.startsWith('@')) };
    return last.alone;
  };
}

/** The folder that references in a file start from. For a linked file it is the one the link leads to. */
export const folderOf = (repo: Repo, absolute: string): string =>
  parent(follow(repo.env.fs, [repo.root, repo.scope === 'all' ? repo.env.home : null], absolute))!;

/** Every `@path` in the body of a file, with the file it points at. */
export function refsIn(repo: Repo, absolute: string): Ref[] {
  const text = textAt(repo, absolute);
  if (text === null) return [];
  const body = frontmatterEnd(text);
  const home = repo.scope === 'all' ? repo.env.home : null;
  const refs = findImports(text.slice(body));
  if (refs.length === 0) return [];
  const lineOf = lineFinder(text);
  const isAlone = aloneFinder(text);
  const folder = folderOf(repo, absolute);
  return refs.flatMap(({ path, offset }): Ref[] => {
    const inHome = path.startsWith('~/');
    if (path.includes('\\') || (inHome && home === null)) return [];
    const to = inHome ? join(home!, path.slice(2)) : join(folder, path);
    const line = lineOf(body + offset);
    return [{ written: `@${path}`, line, to: spelled(repo.env.fs, to), alone: isAlone(line, body + offset) }];
  });
}
