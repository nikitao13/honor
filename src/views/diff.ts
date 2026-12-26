import type { Compiled } from '../core/why.ts';
import type { ContextUnit, LoadStatus } from '../core/types.ts';
import { symbol, tone } from './compile.ts';
import {
  count,
  displayPath,
  formatDir,
  formatPath,
  frameEnd,
  frameTop,
  groupByDir,
  metaSep,
  paint,
  pathBudget,
  rail,
  section,
  splitDir,
  subSection,
  type Style,
  type Tone,
  type ViewContext,
  visibleLength,
} from './style.ts';

type Side = Pick<ContextUnit, 'status' | 'reason'> | null;
export interface DiffRow { path: string; sides: [Side, Side] }

/** Every file either tool looks at. Compares which files load, not what they say. */
export function diff(a: Compiled, b: Compiled, absolute: (of: Compiled, path: string) => string): DiffRow[] {
  const rows = new Map<string, DiffRow>();
  for (const [side, compiled] of [[0, a], [1, b]] as const) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const row = rows.get(key) ?? { path: unit.path, sides: [null, null] };
      row.sides[side] = unit;
      rows.set(key, row);
    }
  }
  return [...rows.values()];
}

const loads = (side: Side): boolean => side?.status === 'LOADED' || side?.status === 'TRUNCATED';
const loadedByBoth = (rows: DiffRow[]): number => rows.filter(({ sides }) => sides.every(loads)).length;

const same = ({ sides }: DiffRow): boolean => sides[0]?.status === sides[1]?.status && sides[0] !== null && sides[1] !== null;

/** Without the rows where both tools load a file in the same way. */
export const onlyDiffering = (rows: DiffRow[]): DiffRow[] => rows.filter((row) => !same(row));

export const diffJson = (all: DiffRow[], tools: string[], onlyDiff = false) => ((rows) => ({
  tools,
  files: rows.map(({ path, sides }) => ({
    path,
    statuses: sides.map((side): LoadStatus | null => side?.status ?? null),
    reasons: sides.map((side) => side?.reason ?? null),
  })),
  loadedByBoth: loadedByBoth(all),
}))(onlyDiff ? onlyDiffering(all) : all);

const STATUS_WORD: Record<LoadStatus, string> = {
  LOADED: 'loaded',
  TRUNCATED: 'truncated',
  CONDITIONAL: 'conditional',
  DROPPED: 'dropped',
};

function rowGlyph({ sides }: DiffRow, style: Style): string {
  if (sides.some((s) => s?.status === 'TRUNCATED')) return paint(style, 'warn', symbol('TRUNCATED', style));
  if (sides.every(loads)) return paint(style, 'good', symbol('LOADED', style));
  if (sides.some(loads)) return paint(style, 'warn', style.ascii ? '?' : '○');
  if (sides.some((s) => s?.status === 'CONDITIONAL')) return paint(style, 'info', symbol('CONDITIONAL', style));
  const loss = sides.some((s) => s?.reason.kind === 'loss');
  return paint(style, loss ? 'bad' : 'dim', symbol('DROPPED', style));
}

function sideSummary(side: Side, style: Style): { text: string; tone: Tone } {
  if (!side) return { text: 'not read', tone: 'dim' };
  return { text: `${symbol(side.status, style)} ${STATUS_WORD[side.status]}`, tone: tone(side.status, side.reason.kind) };
}

export function diffText(
  all: DiffRow[],
  a: Compiled,
  b: Compiled,
  repoName: string,
  style: Style,
  options: { onlyDiff?: boolean } = {},
  ctx?: ViewContext,
): string {
  const rows = (options.onlyDiff ? onlyDiffering(all) : all).map((row) => ({ ...row, path: displayPath(row.path, ctx) }));
  const sep = metaSep(style);
  const both = loadedByBoth(all);
  const { launchDir, target, scope } = a.result.scenario;
  const started = launchDir === '.' ? './' : launchDir;
  const details = `${a.spec.short} vs ${b.spec.short}${sep}started at: ${started}${sep}target: ${target ?? 'none'}${sep}scope: ${scope}`;
  const lines = [frameTop(style, repoName, details)];

  if (rows.length === 0) {
    lines.push(rail(style), rail(style, paint(style, 'dim', all.length === 0 ? 'neither tool finds any instruction files' : 'no differences: both tools treat every file the same')));
  } else {
    const differing = rows.filter((row) => !same(row));
    const identical = rows.filter((row) => same(row));
    const sections = [
      { title: 'Differs', items: differing, sameSection: false },
      { title: 'Same in both', items: identical, sameSection: true },
    ].filter((s) => s.items.length > 0);

    for (const part of sections) {
      lines.push(
        rail(style),
        part.sameSection
          ? subSection(style, part.title, `${count(part.items.length)}`, 'good')
          : section(style, part.title, `${count(part.items.length)}`, 'warn'),
      );
      for (const group of groupByDir(part.items, (r) => r.path)) {
        const itemIndent = group.dir !== null ? '  ' : '';
        if (group.dir !== null) {
          lines.push(rail(style, formatDir(group.dir, style, pathBudget(ctx?.columns, 3, 0))));
        }
        for (const row of group.items) {
          const shownPath = group.dir !== null ? splitDir(row.path).base : row.path;
          const glyph = rowGlyph(row, style);
          let meta: string;
          if (part.sameSection) {
            meta = paint(style, 'dim', `${STATUS_WORD[row.sides[0]!.status]} in both`);
          } else {
            const left = sideSummary(row.sides[0], style);
            const right = sideSummary(row.sides[1], style);
            meta = `${paint(style, 'dim', `${a.spec.short}: `)}${paint(style, left.tone, left.text)}${paint(style, 'dim', `${sep}${b.spec.short}: `)}${paint(style, right.tone, right.text)}`;
          }
          const maxPath = pathBudget(ctx?.columns, 3 + itemIndent.length + 2, 2 + visibleLength(meta));
          const pathText = formatPath(shownPath, style, { maxWidth: maxPath });
          lines.push(rail(style, `${itemIndent}${glyph} ${pathText}  ${meta}`));
        }
      }
    }
  }

  lines.push(rail(style), frameEnd(style, `Loaded by both: ${count(both)} file${both === 1 ? '' : 's'}.`));
  return `${lines.join('\n')}\n`;
}
