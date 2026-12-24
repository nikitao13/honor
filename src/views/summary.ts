import type { Compiled } from '../core/why.ts';
import type { ContextUnit } from '../core/types.ts';
import { budgetJson } from './budget.ts';
import { symbol, tone } from './compile.ts';
import { count, paint, plural, safe, type Style, tokens } from './style.ts';

const MOST_ROWS = 10;
/** With more files than this that every tool loads, the table counts them, so that what differs stays in view. */
const MOST_SHARED = 3;
const MOST_COPIES = 3;
const GAP = '  ';

type Absolute = (of: Compiled, path: string) => string;
/** What a file says, or null when it cannot be read. */
type Content = (of: Compiled, path: string) => string | null;
interface FileRow {
  path: string;
  units: Map<string, ContextUnit>;
  /** Other files with the same text, which other tools load. */
  copies: string[];
}
export interface Difference { path: string; loadedBy: string[]; notLoadedBy: string[] }

const loads = (unit: ContextUnit | undefined): boolean => unit?.status === 'LOADED' || unit?.status === 'TRUNCATED';

/** Every file that a tool looks at, with what each tool does with it. */
function fileRows(results: Compiled[], absolute: Absolute): FileRow[] {
  const files = new Map<string, FileRow>();
  for (const compiled of results) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const file = files.get(key) ?? { path: unit.path, units: new Map(), copies: [] };
      file.units.set(compiled.spec.id, unit);
      files.set(key, file);
    }
  }
  return [...files.values()];
}

/** Files that some of the tools load and others do not. A file that no tool loads is not a difference. */
function differences(results: Compiled[], absolute: Absolute): { same: number; differing: Difference[] } {
  const differing: Difference[] = [];
  let same = 0;
  for (const { path, units } of fileRows(results, absolute)) {
    const loadedBy = results.filter((r) => loads(units.get(r.spec.id))).map((r) => r.spec.id);
    if (loadedBy.length === 0) continue;
    if (loadedBy.length === results.length) same++;
    else differing.push({ path, loadedBy, notLoadedBy: results.filter((r) => !loadedBy.includes(r.spec.id)).map((r) => r.spec.id) });
  }
  return { same, differing };
}

export const summaryJson = (results: Compiled[], absolute: Absolute) => {
  const { same, differing } = differences(results, absolute);
  return { budget: budgetJson(results.map((r) => r.result)), differences: { loadedByAll: same, files: differing } };
};

/**
 * Puts files with the same text on one row, such as links to one file. Two that the same tool loads stay apart, since
 * that tool reads the text twice.
 */
function joinCopies(files: FileRow[], results: Compiled[], content: Content): FileRow[] {
  const byText = new Map<string, FileRow[]>();
  const out: FileRow[] = [];
  for (const file of files) {
    const loadedBy = results.filter((r) => loads(file.units.get(r.spec.id)));
    const text = content(loadedBy[0]!, file.path)?.replaceAll('\r\n', '\n').trimEnd();
    const same = text ? (byText.get(text) ?? []) : [];
    const row = same.find(({ units }) => loadedBy.every((r) => !loads(units.get(r.spec.id))));
    if (row) {
      for (const { spec } of loadedBy) row.units.set(spec.id, file.units.get(spec.id)!);
      row.copies.push(file.path);
      continue;
    }
    out.push(file);
    if (text) byText.set(text, [...same, file]);
  }
  return out;
}

const copiesLine = ({ copies }: { copies: string[] }, style: Style): string[] => {
  if (copies.length === 0) return [];
  const rest = copies.length - MOST_COPIES;
  return [paint(style, 'dim', `    same text: ${copies.slice(0, MOST_COPIES).map((c) => safe(style, c)).join(', ')}${rest > 0 ? ` and ${count(rest)} more` : ''}`)];
};

const shortName = ({ spec }: Compiled): string => spec.name.split(' ')[0]!;

/** Tools can drop a line break at the end or a mark at the start. That is not worth a table. */
const alike = (sizes: number[]): boolean => Math.max(...sizes) - Math.min(...sizes) <= Math.max(2, Math.max(...sizes) * 0.02);

export interface Summary {
  /** What it comes down to, in one sentence. */
  title: string;
  /** Whether the tools load different files, which the title says. */
  differ: boolean;
  lines: string[];
}

/** `columns` is the width of the terminal, if there is one. */
export function summaryText(results: Compiled[], absolute: Absolute, content: Content, style: Style, columns = Infinity): Summary {
  const rows = fileRows(results, absolute);
  const found = rows.filter(({ units }) => results.some((r) => loads(units.get(r.spec.id))));
  const waiting = rows.filter((row) => !found.includes(row) && [...row.units.values()].some((u) => u.status === 'CONDITIONAL')).length;
  const loaded = joinCopies(found, results, content);
  const shared = loaded.filter(({ units }) => results.every((r) => loads(units.get(r.spec.id))));
  const partial = loaded.filter((row) => !shared.includes(row));
  const one = results.length === 1 ? results[0]!.spec.name : null;
  const all = results.length === 2 ? 'Both tools' : `All ${results.length} tools`;
  const more = waiting === 0 ? [] : [
    '', `  ${loaded.length === 0 ? plural(waiting, 'file') : `${count(waiting)} more ${waiting === 1 ? 'file' : 'files'}`} ${waiting === 1 ? 'loads' : 'load'} only in some folders or for some files.`,
  ];

  if (loaded.length === 0) {
    if (waiting === 0) return { title: 'No instruction files found.', differ: false, lines: [] };
    return { title: one ? `${one} loads no files at the start.` : 'No tool loads a file at the start.', differ: false, lines: more };
  }

  const even = partial.length === 0 && shared.every(({ units }) =>
    [...units.values()].every((u) => u.status === 'LOADED') && alike([...units.values()].map((u) => u.loaded.estTokens)));
  if (one || even) {
    const title = one ? `${one} loads ${plural(loaded.length, 'file')}.` : `${all} load the same instructions.`;
    return { title, differ: false, lines: ['', ...fileList(loaded, results, style), ...more] };
  }
  const title = partial.length > 0 ? 'The tools load different files.' : `${all} load the same files, but not the same amount.`;
  const table = fileTable(shared, partial, results, style);
  const fits = table.width <= columns;
  return { title, differ: partial.length > 0, lines: ['', ...(fits ? table.lines : stacked(shared, partial, results, style)), ...more] };
}

const cutNote = (rows: FileRow[]): boolean => rows.some(({ units }) => [...units.values()].some((u) => u.status === 'TRUNCATED'));

/** Each file with its size, for one tool or for tools that all load the same. */
function fileList(files: FileRow[], results: Compiled[], style: Style): string[] {
  const shown = files.slice(0, MOST_ROWS);
  const size = ({ units }: FileRow): number => Math.max(...[...units.values()].map((u) => u.loaded.estTokens));
  const cut = ({ units }: FileRow): string => ([...units.values()].some((u) => u.status === 'TRUNCATED') ? `${GAP}${paint(style, 'warn', `${symbol('TRUNCATED', style)} cut short`)}` : '');
  const total = Math.max(...results.map((r) => r.result.totals.always.estTokens));
  const rows = shown.map((row): [string, string, string] => [safe(style, row.path), tokens(size(row)), cut(row)]);
  const hidden = files.length - shown.length;
  if (files.length > 1) rows.push(['Total', tokens(total), '']);
  const [path, number] = [Math.max(...rows.map((r) => r[0].length)), Math.max(...rows.map((r) => r[1].length))];
  const lines = rows.flatMap(([name, tok, note], i) => [`  ${name.padEnd(path)}   ${tok.padStart(number)} tokens${note}`, ...(shown[i] ? copiesLine(shown[i], style) : [])]);
  if (hidden > 0) lines.splice(-1, 0, `  ${count(hidden)} more; honor --json lists them all`);
  return lines;
}

/** Rows for a table or a list: what every tool loads first, then what differs. */
function pickRows(shared: FileRow[], partial: FileRow[], style: Style) {
  const together = shared.length > MOST_SHARED && partial.length > 0;
  const files = [...(together ? [] : shared), ...partial];
  const shown = files.slice(0, MOST_ROWS).map((row) => ({ ...row, path: safe(style, row.path) }));
  if (together) shown.unshift({ path: `${count(shared.length)} files in every tool`, units: shared[0]!.units, copies: [] });
  return { shown, hidden: files.length - Math.min(files.length, MOST_ROWS) };
}

function fileTable(shared: FileRow[], partial: FileRow[], results: Compiled[], style: Style): { width: number; lines: string[] } {
  const { shown, hidden } = pickRows(shared, partial, style);
  const totals = results.map((r) => count(r.result.totals.always.estTokens));
  const label = 'Tokens, about';
  const path = Math.max(label.length, ...shown.map((r) => r.path.length));
  const widths = results.map((r, i) => Math.max(shortName(r).length, totals[i]!.length));
  const line = (name: string, cells: string[]): string => `  ${name.padEnd(path)} ${cells.map((c) => GAP + c).join('')}`.trimEnd();
  const centred = (text: string, width: number, paintIt = (t: string) => t): string => {
    const left = Math.floor((width - text.length) / 2);
    return `${' '.repeat(left)}${paintIt(text)}${' '.repeat(width - text.length - left)}`;
  };
  const lines = [
    paint(style, 'bold', line('', results.map((r, i) => shortName(r).padStart(widths[i]!)))),
    ...shown.flatMap(({ path: name, units, copies }) => [line(name, results.map((r, i) => {
      const unit = units.get(r.spec.id);
      const loaded = loads(unit);
      return centred(loaded ? symbol(unit!.status, style) : '-', widths[i]!, (t) => paint(style, loaded ? tone(unit!.status, undefined) : 'dim', t));
    })), ...copiesLine({ copies }, style)]),
    ...(hidden > 0 ? [`  ${count(hidden)} more; honor --json lists them all`] : []),
    '',
    line(label, totals.map((t, i) => t.padStart(widths[i]!))),
    '',
    `  ${symbol('LOADED', style)} loads   ${cutNote([...shared, ...partial]) ? `${symbol('TRUNCATED', style)} cut short   ` : ''}- does not load`,
  ];
  return { width: 2 + path + 1 + widths.reduce((sum, w) => sum + GAP.length + w, 0), lines };
}

/** The same as the table, for a terminal that it does not fit in. */
function stacked(shared: FileRow[], partial: FileRow[], results: Compiled[], style: Style): string[] {
  const { shown, hidden } = pickRows(shared, partial, style);
  const width = Math.max(...results.map((r) => shortName(r).length));
  const totals = results.map((r) => count(r.result.totals.always.estTokens));
  const size = Math.max(...totals.map((t) => t.length));
  const lines = shown.flatMap(({ path, units, copies }) => {
    const names = (pick: (unit: ContextUnit | undefined) => boolean): string => results.filter((r) => pick(units.get(r.spec.id))).map(shortName).join(', ');
    const [by, not, cut] = [names(loads), names((u) => !loads(u)), names((u) => u?.status === 'TRUNCATED')];
    return [`  ${path}`, ...copiesLine({ copies }, style), `    loads in ${by}`, ...(not ? [`    not in ${not}`] : []), ...(cut ? [`    cut short in ${cut}`] : [])];
  });
  if (hidden > 0) lines.push(`  ${count(hidden)} more; honor --json lists them all`);
  return [...lines, '', '  Tokens, about', ...results.map((r, i) => `    ${shortName(r).padEnd(width)}  ${totals[i]!.padStart(size)}`)];
}
