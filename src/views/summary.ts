import type { Compiled } from '../core/why.ts';
import type { ContextUnit } from '../core/types.ts';
import { budgetJson } from './budget.ts';
import { bytes, count, paint, safe, type Style, tokens } from './style.ts';

const MOST_DIFFERENCES = 6;
const loads = (unit: ContextUnit | undefined): boolean => unit?.status === 'LOADED' || unit?.status === 'TRUNCATED';

export interface Difference { path: string; loadedBy: string[]; notLoadedBy: string[] }

/** Files that some of the tools load and others do not. A file that no tool loads is not a difference. */
export function differences(results: Compiled[], absolute: (of: Compiled, path: string) => string): { same: number; differing: Difference[] } {
  const files = new Map<string, { path: string; units: Map<string, ContextUnit> }>();
  for (const compiled of results) {
    for (const unit of compiled.result.units) {
      const key = absolute(compiled, unit.path);
      const file = files.get(key) ?? { path: unit.path, units: new Map() };
      file.units.set(compiled.spec.id, unit);
      files.set(key, file);
    }
  }
  const differing: Difference[] = [];
  let same = 0;
  for (const { path, units } of files.values()) {
    const loadedBy = results.filter((r) => loads(units.get(r.spec.id))).map((r) => r.spec.id);
    if (loadedBy.length === 0) continue;
    if (loadedBy.length === results.length) same++;
    else differing.push({ path, loadedBy, notLoadedBy: results.filter((r) => !loadedBy.includes(r.spec.id)).map((r) => r.spec.id) });
  }
  return { same, differing };
}

export const summaryJson = (results: Compiled[], absolute: (of: Compiled, path: string) => string) => {
  const { same, differing } = differences(results, absolute);
  return { budget: budgetJson(results.map((r) => r.result)), differences: { loadedByAll: same, files: differing } };
};

export function summaryLines(results: Compiled[], absolute: (of: Compiled, path: string) => string, style: Style): string[] {
  const clean = (text: string): string => safe(style, text);
  const budget = budgetJson(results.map((r) => r.result));
  const id = Math.max(...budget.map((b) => b.tool.length));
  const size = Math.max(...budget.map((b) => bytes(b.always.bytes).length));
  const lines = [paint(style, 'bold', 'Always loaded')];
  for (const { tool, always, caps } of budget) {
    const cap = caps.filter((c) => c.max > 0).map((c) => `${Math.floor((c.used / c.max) * 100)}% of cap`).join(', ');
    lines.push(`  ${tool.padEnd(id)}  ${bytes(always.bytes).padStart(size)}  ${tokens(always.estTokens).padStart(7)}  ${cap}`.trimEnd());
  }
  const { same, differing } = differences(results, absolute);
  lines.push('', paint(style, 'bold', 'Differences between tools'));
  if (results.length < 2) lines.push('  only one tool selected');
  else if (differing.length === 0) lines.push(`  none: every file that loads, loads in all ${results.length} tools (${count(same)} files)`);
  else {
    lines.push(same === 0 ? '  no file loads in every tool:' : `  ${count(same)} ${same === 1 ? 'file loads' : 'files load'} in every tool; these do not:`);
    const width = Math.max(...differing.slice(0, MOST_DIFFERENCES).map((d) => clean(d.path).length));
    for (const d of differing.slice(0, MOST_DIFFERENCES)) {
      lines.push(`  ${clean(d.path).padEnd(width)}  loaded by ${d.loadedBy.join(', ')}; not by ${d.notLoadedBy.join(', ')}`);
    }
    if (differing.length > MOST_DIFFERENCES) lines.push(`  ${count(differing.length - MOST_DIFFERENCES)} more; --json lists them all`);
    lines.push('  honor --diff <a,b> compares two tools; honor --find <text> follows one rule');
  }
  lines.push('');
  return lines;
}
