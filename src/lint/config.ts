import { globTest } from '../core/glob.ts';
import { join } from '../core/paths.ts';
import type { ReadOnlyFs } from '../core/types.ts';
import { type Diagnostic, RULES } from './types.ts';

export const RC = '.honorrc.json';

export interface Ignore { rule: string; path?: string; reason: string }
export interface Rc { tools: string[] | null; ignore: Ignore[]; layout: string | null }

/** The settings file is wrong. Running with half of it would hide findings, so nothing runs. */
export class RcError extends Error {
  constructor(problem: string, file = RC) {
    super(`${file}: ${problem}`);
  }
}

const isTable = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function onlyKeys(table: Record<string, unknown>, allowed: string[], where: string, file?: string): void {
  const unknown = Object.keys(table).find((key) => !allowed.includes(key));
  if (unknown !== undefined) throw new RcError(`unknown key ${JSON.stringify(unknown)}${where}; allowed: ${allowed.join(', ')}`, file);
}

/** What a settings file holds, or null when there is none. */
function readRc(fs: ReadOnlyFs, dir: string, file?: string): Record<string, unknown> | null {
  const path = join(dir, RC);
  if (fs.stat(path) === null) return null;
  let text: string;
  try {
    text = new TextDecoder().decode(fs.readFile(path));
  } catch {
    throw new RcError('cannot be read', file);
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new RcError('is not valid JSON', file);
  }
  if (!isTable(value)) throw new RcError('must be a JSON object', file);
  return value;
}

function layoutOf({ layout = null }: Record<string, unknown>, layouts: readonly string[], file?: string): string | null {
  if (layout !== null && !layouts.includes(layout as string)) {
    throw new RcError(`unknown layout ${JSON.stringify(layout)}; available: ${layouts.join(', ')}`, file);
  }
  return layout as string | null;
}

function schemaOf(value: Record<string, unknown>, file?: string): void {
  if (value.$schema === undefined) return;
  if (typeof value.$schema !== 'string' || value.$schema.trim() === '') throw new RcError('$schema must be a non-empty string', file);
}

/** Like loadOwnLayout, but a broken personal file only costs the layout, with a note saying why. */
export function tryLoadOwnLayout(fs: ReadOnlyFs, home: string, layouts: readonly string[]): { layout: string | null; note: string | null } {
  try {
    return { layout: loadOwnLayout(fs, home, layouts), note: null };
  } catch (error) {
    if (error instanceof RcError) return { layout: null, note: `${error.message}; using default layout` };
    throw error;
  }
}

/** The user's own settings. They can only change how results look, so that a check finds the same on every machine. */
export function loadOwnLayout(fs: ReadOnlyFs, home: string, layouts: readonly string[]): string | null {
  const file = `~/${RC}`;
  const value = readRc(fs, home, file);
  if (value === null) return null;
  onlyKeys(value, ['$schema', 'layout'], '', file);
  schemaOf(value, file);
  return layoutOf(value, layouts, file);
}

export function loadRc(fs: ReadOnlyFs, root: string, toolIds: string[], layouts: readonly string[]): Rc {
  const value = readRc(fs, root);
  if (value === null) return { tools: null, ignore: [], layout: null };
  onlyKeys(value, ['$schema', 'tools', 'ignore', 'layout'], '');
  schemaOf(value);

  const { tools = null, ignore = [] } = value;
  if (tools !== null) {
    if (!Array.isArray(tools) || tools.length === 0) throw new RcError('tools must be a list with at least one tool');
    const unknown = tools.find((id) => !toolIds.includes(id as string));
    if (unknown !== undefined) throw new RcError(`unknown tool ${JSON.stringify(unknown)}; available: ${toolIds.join(', ')}`);
  }
  if (!Array.isArray(ignore)) throw new RcError('ignore must be a list');
  ignore.forEach((entry: unknown, i) => {
    const where = ` in ignore entry ${i + 1}`;
    if (!isTable(entry)) throw new RcError(`ignore entry ${i + 1} must be an object`);
    onlyKeys(entry, ['rule', 'path', 'reason'], where);
    if (typeof entry.rule !== 'string' || !Object.hasOwn(RULES, entry.rule)) throw new RcError(`unknown rule ${JSON.stringify(entry.rule ?? null)}${where}`);
    if (typeof entry.reason !== 'string' || entry.reason.trim() === '') throw new RcError(`a reason is missing${where}`);
    if (entry.path !== undefined && (typeof entry.path !== 'string' || entry.path === '')) throw new RcError(`path must be text${where}`);
    if (entry.path !== undefined && samePath(entry.path as string) === null) throw new RcError(`path is too complex${where}`);
  });
  return { tools: tools as string[] | null, ignore: ignore as Ignore[], layout: layoutOf(value, layouts) };
}

/** Leaves out ignored findings, and says which entries no longer match anything. */
export function applyIgnores(diagnostics: Diagnostic[], ignore: Ignore[]): { kept: Diagnostic[]; ignored: number; unused: string[] } {
  const used = new Set<Ignore>();
  const tests = ignore.map((entry) => ({ entry, matches: entry.path === undefined ? () => true : (samePath(entry.path) ?? (() => false)) }));
  const kept = diagnostics.filter((d) => {
    const hits = tests.filter(({ entry, matches }) => entry.rule === d.rule && matches(d.path));
    for (const { entry } of hits) used.add(entry);
    return hits.length === 0;
  });
  const unused = ignore.filter((entry) => !used.has(entry))
    .map(({ rule, path }) => `${RC}: ignoring ${rule}${path === undefined ? '' : ` in ${path}`} matches no finding, so the entry can go.`);
  return { kept, ignored: diagnostics.length - kept.length, unused };
}

const BRACKETS = '()[]';
/** Puts characters that mean nothing in a pattern in place of brackets. */
const plainBrackets = (text: string): string => text.replace(/[()[\]]/g, (c) => String.fromCharCode(0xe000 + BRACKETS.indexOf(c)));

/**
 * Some frameworks have folders such as `(shop)` and `[id]`, so brackets match themselves as well as what they mean in a
 * pattern. Null when the pattern is too complex.
 */
function samePath(wanted: string): ((path: string) => boolean) | null {
  const [glob, plain] = [globTest(wanted), globTest(plainBrackets(wanted))];
  if (!glob && !plain) return null;
  return (path) => glob?.(path) === true || plain?.(plainBrackets(path)) === true;
}
