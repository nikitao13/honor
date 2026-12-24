import type { Compiled } from '../core/why.ts';
import type { ContextUnit, LoadStatus } from '../core/types.ts';
import { header, symbol, tone } from './compile.ts';
import { count, paint, type Style, safe } from './style.ts';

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

export const diffJson = (rows: DiffRow[], tools: string[]) => ({
  tools,
  files: rows.map(({ path, sides }) => ({
    path,
    statuses: sides.map((side): LoadStatus | null => side?.status ?? null),
    reasons: sides.map((side) => side?.reason ?? null),
  })),
  loadedByBoth: loadedByBoth(rows),
});

export function diffText(rows: DiffRow[], a: Compiled, b: Compiled, repoName: string, style: Style): string {
  const pathWidth = Math.max(30, ...rows.map((r) => safe(style, r.path).length)) + 4;
  const column = Math.max(15, a.spec.name.length + 2);
  const cell = (side: Side, last: boolean): string => {
    const text = side ? `${symbol(side.status, style)} ${side.status}` : '- not read';
    return paint(style, side ? tone(side.status, side.reason.kind) : 'dim', text) + (last ? '' : ' '.repeat(column - text.length));
  };
  const both = loadedByBoth(rows);
  const lines = [
    header(a.result, repoName, style),
    '',
    paint(style, 'bold', `  ${' '.repeat(pathWidth)}${a.spec.name.toUpperCase().padEnd(column)}${b.spec.name.toUpperCase()}`),
    ...rows.map(({ path, sides }) => `  ${safe(style, path).padEnd(pathWidth)}${cell(sides[0], false)}${cell(sides[1], true)}`),
    ...(rows.length === 0 ? ['  neither tool finds any instruction files'] : []),
    '',
    `Loaded by both: ${count(both)} file${both === 1 ? '' : 's'}.`,
  ];
  return `${lines.join('\n')}\n`;
}
