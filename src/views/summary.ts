import { findImports } from '../core/markdown.ts';
import type { Compiled } from '../core/why.ts';
import type { ContextUnit } from '../core/types.ts';
import { budgetJson } from './budget.ts';
import { symbol, tone } from './compile.ts';
import {
  count,
  displayPath,
  formatDir,
  formatPath,
  groupByDir,
  metaSep,
  paint,
  pathBudget,
  plural,
  safe,
  splitDir,
  type Style,
  tokens,
  type Tone,
  type ViewContext,
  visibleLength,
} from './style.ts';

const MOST_ROWS = 10;
/** With more files than this that every tool loads, the table counts them, so that what differs stays in view. */
const MOST_SHARED = 3;
/** The row for one tool names this many files that it loads, and as many that it misses. */
const MOST_NAMES = 4;
const GAP = '   ';
const BAR = 16;
/** Below this width a bar would leave no room for the names of files. */
const ROOM_FOR_BAR = 67;
const WIDEST = 97;
const MIN_TABLE_PATH = 20;

export const LAYOUTS = ['table', 'list', 'tools'] as const;
export type Layout = (typeof LAYOUTS)[number];

type Absolute = (of: Compiled, path: string) => string;
/** What a file says, or null when it cannot be read. */
type Content = (of: Compiled, path: string) => string | null;
interface FileRow {
  path: string;
  units: Map<string, ContextUnit>;
  /** Other files with the same text, which other tools load. */
  copies: string[];
  /** Where the files on this row are on disk. */
  keys: string[];
}
export interface Difference { path: string; loadedBy: string[]; notLoadedBy: string[] }

const loads = (unit: ContextUnit | undefined): boolean => unit?.status === 'LOADED' || unit?.status === 'TRUNCATED';

/** Every file that a tool looks at, with what each tool does with it. */
function fileRows(results: Compiled[], absolute: Absolute): FileRow[] {
  const files = new Map<string, FileRow>();
  for (const compiled of results) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const file = files.get(key) ?? { path: unit.path, units: new Map(), copies: [], keys: [key] };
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
      row.keys.push(...file.keys);
      continue;
    }
    out.push(file);
    if (text) byText.set(text, [...same, file]);
  }
  return out;
}

/** Whether a file holds nothing but headings and imports, so that a tool which has what it imports misses nothing. */
export const onlyPoints = (text: string): boolean =>
  text.split('\n').map((line) => line.trim()).every((line) => line === '' || /^#{1,6}\s/.test(line) || line.split(/\s+/).every((word) => word.startsWith('@')));

/**
 * Takes out files that only point to others, such as a CLAUDE.md that says `@AGENTS.md`, so that only what
 * they lead to is shown. A file stays when a tool reads it and does not get everything it points to, because then that is a real gap.
 */
function foldPointers(files: FileRow[], results: Compiled[], absolute: Absolute, content: Content): FileRow[] {
  const rows = [...files];
  for (const file of files) {
    const readers = results.filter((r) => loads(file.units.get(r.spec.id)));
    const text = content(readers[0]!, file.path);
    if (text === null || file.copies.length > 0 || !onlyPoints(text)) continue;
    const wanted = new Set(findImports(text).map((i) => i.path)).size;
    const targets = new Set<FileRow>();
    const reached = new Set<string>();
    for (const reader of readers) {
      const from = file.units.get(reader.spec.id)!.path;
      for (const unit of reader.result.units) {
        if (unit.importedFrom?.path !== from || !loads(unit)) continue;
        const key = absolute(reader, unit.path);
        const row = rows.find((other) => other !== file && other.keys.includes(key));
        if (!row) continue;
        reached.add(key);
        targets.add(row);
      }
    }
    const complete = wanted > 0 && reached.size === wanted
      && [...targets].every(({ units }) => readers.every((r) => loads(units.get(r.spec.id))));
    if (complete) rows.splice(rows.indexOf(file), 1);
  }
  return rows;
}

const shortName = ({ spec }: Compiled): string => spec.short;

/** Tools can drop a line break at the end or a mark at the start. That is not worth a table. */
const alike = (sizes: number[]): boolean => Math.max(...sizes) - Math.min(...sizes) <= Math.max(2, Math.max(...sizes) * 0.02);

export interface Summary {
  /** What it comes down to, in one sentence. */
  title: string;
  /** Whether the tools load different files, which the title says. */
  differ: boolean;
  /** Whether the title says that the tools load the same, which reads as an all-clear. */
  same?: true;
  lines: string[];
}

/** The gap in one sentence: which tool misses files, or how many files are not everywhere. */
function gap(partial: FileRow[], results: Compiled[]): string {
  const missing = results.map((r) => ({ name: shortName(r), files: partial.filter(({ units }) => !loads(units.get(r.spec.id))).length })).filter(({ files }) => files > 0);
  if (missing.length === 1) return `${missing[0]!.name} misses ${plural(missing[0]!.files, 'file')}`;
  if (missing.length === 2 && results.length > 2) return `${missing[0]!.name} and ${missing[1]!.name} miss files`;
  return `${plural(partial.length, 'file')} ${partial.length === 1 ? 'does' : 'do'} not load in every tool`;
}

/** `columns` is the available inner width (after the 3-char rail prefix), or Infinity when piped. */
export function summaryText(
  results: Compiled[],
  absolute: Absolute,
  content: Content,
  style: Style,
  layout: Layout,
  columns = Infinity,
  showAll = false,
  ctx?: ViewContext,
): Summary {
  const innerColumns = Number.isFinite(columns) ? Math.max(36, columns - 3) : Infinity;
  const viewCtx: ViewContext = { ...ctx, columns: innerColumns };
  const rows = fileRows(results, absolute).map((row) => ({ ...row, path: displayPath(row.path, viewCtx) }));
  const found = rows.filter(({ units }) => results.some((r) => loads(units.get(r.spec.id))));
  const waiting = rows.filter((row) => !found.includes(row) && [...row.units.values()].some((u) => u.status === 'CONDITIONAL')).length;
  const joined = joinCopies(found, results, content);
  // With one tool there is no gap to explain, so every file it loads is shown.
  const loaded = results.length === 1 ? joined : foldPointers(joined, results, absolute, content);
  const shared = loaded.filter(({ units }) => results.every((r) => loads(units.get(r.spec.id))));
  const partial = loaded.filter((row) => !shared.includes(row));
  const one = results.length === 1 ? shortName(results[0]!) : null;
  const all = results.length === 2 ? 'Both tools' : `All ${results.length} tools`;
  const more = waiting === 0 ? [] : [
    '', paint(style, 'dim', `${loaded.length === 0 ? plural(waiting, 'file') : `${count(waiting)} more ${waiting === 1 ? 'file' : 'files'}`} ${waiting === 1 ? 'loads' : 'load'} only in some folders or for some files.`),
  ];

  if (loaded.length === 0) {
    if (waiting === 0) return { title: 'No instruction files found', differ: false, lines: [] };
    return { title: one ? `${one} loads no files at the start` : 'No tool loads a file at the start', differ: false, lines: more };
  }

  const even = partial.length === 0 && shared.every(({ units }) =>
    [...units.values()].every((u) => u.status === 'LOADED') && alike([...units.values()].map((u) => u.loaded.estTokens)));
  if (one || even) {
    const title = one ? `${one} loads ${plural(loaded.length, 'file')}` : `${all} load the same instructions${waiting > 0 ? ' at the start' : ''}`;
    return { title, differ: false, ...(!one && { same: true }), lines: ['', ...fileList(loaded, results, style, innerColumns, showAll), ...more] };
  }
  const title = partial.length > 0 ? gap(partial, results) : `${all} load the same files, but not the same amount`;
  const picked = pickRows(shared, partial, showAll);
  const lines = layout === 'tools' ? toolRows(shared, partial, results, style, innerColumns)
    : (layout === 'table' ? fileTable(picked, results, style, innerColumns) : null) ?? groupedList(picked, results, style, innerColumns);
  return { title, differ: partial.length > 0, lines: ['', ...lines, ...more] };
}

const isCut = ({ units }: FileRow): boolean => [...units.values()].some((u) => u.status === 'TRUNCATED');
const sizeOf = ({ units }: FileRow): number => Math.max(...[...units.values()].map((u) => u.loaded.estTokens));
const cutMark = (style: Style): string => paint(style, 'warn', `${symbol('TRUNCATED', style)} cut short`);
const miss = (style: Style): string => (style.ascii ? '-' : '○');
const moreFiles = (hidden: number, style: Style): string[] => (hidden > 0 ? [paint(style, 'dim', `${count(hidden)} more; honor --json lists them all`)] : []);
const totalsOf = (results: Compiled[]): number[] => results.map((r) => r.result.totals.always.estTokens);

const copiesText = ({ copies }: FileRow): string =>
  copies.length > 0 ? ` +${plural(copies.length, 'copy').replace(/copys$/, 'copies')}` : '';

/** Styled path (dim dir, bold filename) with optional `+N copies` suffix. */
function label(path: string, row: FileRow, style: Style, maxPath?: number): { width: number; text: string } {
  const extra = copiesText(row);
  const budget = maxPath !== undefined ? Math.max(8, maxPath - extra.length) : undefined;
  const formatted = formatPath(path, style, { maxWidth: budget });
  const text = formatted + (extra ? paint(style, 'dim', extra) : '');
  return { width: visibleLength(text), text };
}

/** Leading status glyph + styled path + compact trailing dim metadata, grouped by directory when 2+ share a folder. */
function compactFileLines(rows: FileRow[], indent: string, style: Style, columns: number): string[] {
  const sep = metaSep(style);
  const out: string[] = [];
  for (const group of groupByDir(rows, (r) => r.path)) {
    const itemIndent = group.dir !== null ? `${indent}  ` : indent;
    if (group.dir !== null) {
      out.push(`${indent}${formatDir(group.dir, style, pathBudget(columns, indent.length, 0))}`);
    }
    for (const row of group.items) {
      const cut = isCut(row);
      const glyph = cut ? paint(style, 'warn', symbol('TRUNCATED', style)) : paint(style, 'good', symbol('LOADED', style));
      const shownPath = group.dir !== null ? splitDir(row.path).base : row.path;
      const extra = copiesText(row);
      const tokShort = tokens(sizeOf(row));
      const fullMeta = `${tokShort} tokens${cut ? `${sep}cut short` : ''}`;
      const shortMeta = `${tokShort}${cut ? `${sep}cut short` : ''}`;
      const fullFits = !Number.isFinite(columns) || itemIndent.length + 2 + safe(style, shownPath).length + extra.length + 2 + fullMeta.length <= columns;
      const meta = fullFits ? fullMeta : shortMeta;
      const maxPath = pathBudget(columns, itemIndent.length + 2, 2 + meta.length);
      const name = label(shownPath, row, style, maxPath);
      const metaText = cut
        ? `${paint(style, 'dim', fullFits ? `${tokShort} tokens${sep}` : `${tokShort}${sep}`)}${cutMark(style)}`
        : paint(style, 'dim', meta);
      out.push(`${itemIndent}${glyph} ${name.text}  ${metaText}`);
    }
  }
  return out;
}

/** Each file with its size, for one tool or for tools that all load the same. */
function fileList(files: FileRow[], results: Compiled[], style: Style, columns: number, showAll = false): string[] {
  const shown = showAll ? files : files.slice(0, MOST_ROWS);
  const totals = totalsOf(results);
  const lines = compactFileLines(shown, '', style, columns);
  lines.push(...moreFiles(files.length - shown.length, style));
  if (files.length > 1) {
    const text = alike(totals) ? 'Total' : 'Total, at most';
    lines.push(paint(style, 'dim', `${text}  ${tokens(Math.max(...totals))} tokens`));
  }
  return lines;
}

/** Folders are left out of a name only if it still says which file is meant: not for `AGENTS.md`, nor for two of a name. */
function shortNames(rows: FileRow[]): Map<FileRow, string> {
  const last = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
  const times = (name: string): number => rows.filter(({ path }) => last(path) === name).length;
  return new Map(rows.map((row) => {
    const name = last(row.path);
    const tells = /[a-z]/.test(name.split('.')[0]!) && times(name) === 1;
    return [row, isPersonal(row) && tells ? name : row.path];
  }));
}
const isPersonal = ({ path }: FileRow): boolean => /^[~$]/.test(path);
const isOutside = ({ path }: FileRow): boolean => /^(?:\.\.\/|\/|[A-Za-z]:)/.test(path);

interface Picked { shown: FileRow[]; hidden: number; everywhere: number }

/** Rows for a table or a list: what every tool loads first, then what differs. */
function pickRows(shared: FileRow[], partial: FileRow[], showAll = false): Picked {
  const together = shared.length > MOST_SHARED && partial.length > 0;
  const files = [...(together ? [] : shared), ...partial];
  const shown = showAll ? files : files.slice(0, MOST_ROWS);
  return { shown, hidden: files.length - shown.length, everywhere: together ? shared.length : 0 };
}

/** A row for each file and a column for each tool, or null when the terminal is too narrow for it. */
function fileTable({ shown, hidden, everywhere }: Picked, results: Compiled[], style: Style, columns: number): string[] | null {
  const totals = totalsOf(results).map(count);
  const names = shortNames(shown);
  const many = `${count(everywhere)} files in every tool`;
  const widths = results.map((r, i) => Math.max(shortName(r).length, totals[i]!.length));
  const toolWidth = widths.reduce((sum, w) => sum + GAP.length + w, 0);
  const maxFirstAllowed = Number.isFinite(columns) ? columns - toolWidth : Infinity;
  if (maxFirstAllowed < Math.max('Tokens'.length, MIN_TABLE_PATH)) return null;

  const naturalFirst = Math.max('Tokens'.length, everywhere > 0 ? many.length : 0, ...shown.map((row) => label(names.get(row)!, row, style).width));
  const first = Math.min(naturalFirst, maxFirstAllowed);
  const width = first + toolWidth;
  if (width > columns) return null;

  type Cell = { text: string; look: Tone | null };
  const line = (name: { width: number; text: string }, cells: Cell[]): string => {
    let out = `${name.text}${' '.repeat(Math.max(0, first - name.width))}`;
    cells.forEach(({ text, look }, i) => {
      const left = Math.floor((widths[i]! - text.length) / 2);
      const right = i === cells.length - 1 ? 0 : widths[i]! - text.length - left;
      out += `${GAP}${' '.repeat(left)}${look ? paint(style, look, text) : text}${' '.repeat(right)}`;
    });
    return out;
  };
  const plain = (text: string, look: Tone | null = null) => ({ width: text.length, text: look ? paint(style, look, text) : text });
  const rule = paint(style, 'dim', (style.ascii ? '-' : '─').repeat(width));
  const missed = results.map((r) => shown.some(({ units }) => !loads(units.get(r.spec.id))));
  const groups = ([
    ['Project', shown.filter((row) => !isPersonal(row) && !isOutside(row))],
    ['Outside the repo', shown.filter(isOutside)],
    ['Personal', shown.filter(isPersonal)],
  ] as [string, FileRow[]][]).filter(([, rows]) => rows.length > 0);
  const blocks = groups.map(([title, rows]) => [
    ...(groups.length > 1 ? [paint(style, 'dim', title)] : []),
    ...rows.map((row) => line(label(names.get(row)!, row, style, first), results.map((r): Cell => {
      const unit = row.units.get(r.spec.id);
      return loads(unit) ? { text: symbol(unit!.status, style), look: tone(unit!.status, undefined) } : { text: miss(style), look: 'warn' };
    }))),
  ]);
  if (everywhere > 0) blocks.unshift([line(plain(many), results.map(() => ({ text: symbol('LOADED', style), look: 'good' })))]);
  return [
    line(plain(''), results.map((r, i) => ({ text: shortName(r), look: missed[i] && !missed.every(Boolean) ? 'warn' : 'bold' }))),
    rule,
    ...blocks.flatMap((block, i) => (i > 0 ? ['', ...block] : block)),
    ...moreFiles(hidden, style),
    rule,
    line(plain('Tokens', 'dim'), totals.map((text) => ({ text, look: 'dim' }))),
    '',
    paint(style, 'dim', `${symbol('LOADED', style)} loads   ${shown.some(isCut) ? `${symbol('TRUNCATED', style)} cut short   ` : ''}${shown.some(({ units }) => results.some((r) => !loads(units.get(r.spec.id)))) ? `${miss(style)} misses` : ''}`.trimEnd()),
  ];
}

const listed = (names: string[]): string => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!);

/** Files under the tools that load them. */
function groupedList({ shown, hidden, everywhere }: Picked, results: Compiled[], style: Style, columns: number): string[] {
  const heading = (by: Compiled[]): string => {
    const names = by.map(shortName);
    const without = results.filter((r) => !by.includes(r)).map(shortName);
    if (without.length === 0) return paint(style, 'bold', `${results.length === 2 ? 'Both tools' : `All ${results.length} tools`} load`);
    if (names.length === 1) return paint(style, 'bold', `Only ${names[0]} loads`);
    if (without.length > 1) return paint(style, 'bold', `${listed(names)} load`);
    return `${paint(style, 'bold', 'All but ')}${paint(style, 'warn', without[0]!)}${paint(style, 'bold', ' load')}`;
  };
  const groups = new Map<string, { by: Compiled[]; rows: FileRow[] }>();
  if (everywhere > 0) groups.set(results.map((r) => r.spec.id).join(), { by: results, rows: [] });
  for (const row of shown) {
    const by = results.filter((r) => loads(row.units.get(r.spec.id)));
    const key = by.map((r) => r.spec.id).join();
    const group = groups.get(key) ?? { by, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  const blocks = [...groups.values()].map(({ by, rows }) => {
    const mark = by.length === results.length ? paint(style, 'good', symbol('LOADED', style)) : paint(style, 'warn', miss(style));
    return [
      `${mark} ${heading(by)}`,
      ...(rows.length === 0 ? [`  ${paint(style, 'dim', `${count(everywhere)} files`)}`] : []),
      ...compactFileLines(rows, '  ', style, columns),
    ];
  });
  const lines = blocks.flatMap((block, i) => (i > 0 ? ['', ...block] : block)).concat(moreFiles(hidden, style));
  // A file can come out in different sizes, and then one number for it is not enough.
  const uneven = shown.some(({ units }) => !alike([...units.values()].filter(loads).map((u) => u.loaded.estTokens)));
  if (!uneven) return lines;
  const totals = totalsOf(results).map(count);
  const [name, size] = [Math.max(...results.map((r) => shortName(r).length)), Math.max(...totals.map((t) => t.length))];
  return [...lines, '', paint(style, 'dim', 'Tokens in total'), ...results.map((r, i) => `  ${shortName(r).padEnd(name)}  ${paint(style, 'dim', totals[i]!.padStart(size))}`)];
}

/** A row for each tool: a bar for how much it loads, then the names of what it loads and misses. */
function toolRows(shared: FileRow[], partial: FileRow[], results: Compiled[], style: Style, columns: number): string[] {
  const files = [...shared, ...partial];
  const names = shortNames(files);
  const totals = totalsOf(results);
  const [most, name, size] = [Math.max(...totals, 1), Math.max(...results.map((r) => shortName(r).length)), Math.max(...totals.map((t) => count(t).length))];
  const wide = columns >= ROOM_FOR_BAR;
  const [full, empty] = style.ascii ? ['#', '.'] : ['━', '─'];
  const tokUnit = wide ? ' tok' : '';
  const start = name + 2 + (wide ? BAR + 2 : 0) + size + tokUnit.length + 2;
  const room = Math.max(16, Math.min(columns, WIDEST) - start);

  return results.flatMap((r, i) => {
    const has = files.filter(({ units }) => loads(units.get(r.spec.id)));
    const lacks = partial.filter((row) => !has.includes(row));
    const look: Tone = lacks.length > 0 && results.some((other) => partial.every(({ units }) => loads(units.get(other.spec.id)))) ? 'warn' : 'good';
    const words = (rows: FileRow[], before = ''): { raw: string; styled: string }[] => {
      const parts = rows.slice(0, MOST_NAMES).map((row) => {
        const cut = row.units.get(r.spec.id)?.status === 'TRUNCATED' ? ` ${symbol('TRUNCATED', style)} cut short` : '';
        const shownName = safe(style, names.get(row)!);
        return {
          raw: `${shownName}${cut}`,
          styled: `${formatPath(names.get(row)!, style, { maxWidth: Math.max(12, room - before.length - cut.length - 1) })}${cut ? paint(style, 'warn', cut) : ''}`,
        };
      });
      if (rows.length > MOST_NAMES) {
        const more = `${count(rows.length - MOST_NAMES)} more`;
        parts.push({ raw: more, styled: paint(style, 'gray', more) });
      }
      return parts.map((part, at) => {
        const comma = at < parts.length - 1 ? ',' : '';
        const lead = at === 0 ? before : '';
        return { raw: `${lead}${part.raw}${comma}`, styled: `${lead}${part.styled}${comma}` };
      });
    };
    const pieces = [
      ...(has.length > 0 ? words(has) : [{ raw: 'nothing', styled: paint(style, 'gray', 'nothing') }]).map((p) => ({ ...p, space: 1 })),
      ...words(lacks, '').map((p, at) => ({
        raw: `${at === 0 ? `${miss(style)} misses ` : ''}${p.raw}`,
        styled: `${at === 0 ? `${paint(style, 'warn', miss(style))} ${paint(style, 'gray', 'misses')} ` : ''}${p.styled}`,
        space: at === 0 ? 2 : 1,
      })),
    ];
    const lines: string[] = [];
    let used = 0;
    for (const { styled, space } of pieces) {
      const len = visibleLength(styled);
      if (lines.length === 0 || used + space + len > room) {
        lines.push(styled);
        used = len;
      } else {
        lines[lines.length - 1] += ' '.repeat(space) + styled;
        used += space + len;
      }
    }
    const filled = totals[i] === 0 ? 0 : Math.max(1, Math.round((totals[i]! / most) * BAR));
    const bar = wide ? `${paint(style, look, full!.repeat(filled))}${filled < BAR ? paint(style, 'gray', empty!.repeat(BAR - filled)) : ''}  ` : '';
    const tokText = paint(style, 'gray', `${count(totals[i]!).padStart(size)}${tokUnit}`);
    const head = `${paint(style, 'bold', shortName(r))}${' '.repeat(name - shortName(r).length)}  ${bar}${tokText}  `;
    return lines.map((text, at) => (at === 0 ? head : ' '.repeat(start)) + text);
  });
}
