import type { CompiledContext, ContextUnit } from '../core/types.ts';
import { bytes, paint, type Style, safe, tokens } from './style.ts';

const largest = (units: ContextUnit[]): ContextUnit | null =>
  units.filter((u) => u.when === 'start').reduce<ContextUnit | null>((a, b) => (a && a.loaded.bytes >= b.loaded.bytes ? a : b), null);

export function budgetJson(results: CompiledContext[]) {
  return results.map(({ tool, totals, budgets, units }) => {
    const top = largest(units);
    return {
      tool: tool.id,
      always: totals.always,
      conditional: totals.conditional,
      largest: top && { path: top.path, bytes: top.loaded.bytes },
      caps: budgets.map(({ id, max, used }) => ({ id, max, used })),
    };
  });
}

export interface WorstEntry { launchDir: string; contexts: CompiledContext[] }

/** For each tool, the folder to start it in where it always loads the most. The first folder wins a tie. */
export function budgetWorstJson(worst: WorstEntry[]) {
  const [first] = worst;
  if (!first) return [];
  return first.contexts.map((_, i) => {
    let top = first;
    for (const entry of worst) if (entry.contexts[i]!.totals.always.bytes > top.contexts[i]!.totals.always.bytes) top = entry;
    const [worstOne, atRoot] = [top.contexts[i]!, first.contexts[i]!];
    const largestFile = largest(worstOne.units);
    return {
      tool: worstOne.tool.id,
      launchDir: top.launchDir,
      always: worstOne.totals.always,
      conditional: worstOne.totals.conditional,
      largest: largestFile && { path: largestFile.path, bytes: largestFile.loaded.bytes },
      atRoot: atRoot.totals.always,
      folders: worst.length,
    };
  });
}

export function budgetWorstText(worst: WorstEntry[], repoName: string, style: Style): string {
  const rows = budgetWorstJson(worst).map((r) => [r.tool, r.launchDir === '.' ? './' : safe(style, r.launchDir), bytes(r.always.bytes), tokens(r.always.estTokens), bytes(r.atRoot.bytes)]);
  const width = (column: number): number => Math.max(...rows.map((row) => row[column]!.length));
  const [id, dir, size, est] = [width(0), Math.max('STARTED IN'.length, width(1)), width(2), width(3)];
  const lines = [
    safe(style, `${repoName}   worst launch folder of ${worst.length} checked   scope: ${worst[0]?.contexts[0]?.scenario.scope ?? 'all'}`),
    '',
    paint(style, 'bold', `  ${' '.repeat(id)}    ${'STARTED IN'.padEnd(dir)}    ${'ALWAYS'.padEnd(size + 2 + est)}    AT THE REPO ROOT`),
    ...rows.map((r) => `  ${r[0]!.padEnd(id)}    ${r[1]!.padEnd(dir)}    ${r[2]!.padStart(size)}  ${r[3]!.padStart(est)}    ${r[4]}`),
    '',
    '~ marks tokens: bytes / 4, an estimate. Bytes are exact.',
  ];
  return `${lines.join('\n')}\n`;
}

export function budgetText(results: CompiledContext[], repoName: string, style: Style): string {
  const { launchDir, scope } = results[0]!.scenario;
  const rows = budgetJson(results).map(({ tool, always, conditional, largest: top, caps }) => [
    tool,
    bytes(always.bytes),
    tokens(always.estTokens),
    bytes(conditional.bytes),
    tokens(conditional.estTokens),
    top ? safe(style, top.path) : 'loads nothing',
    top ? bytes(top.bytes) : '',
    caps.filter((c) => c.max > 0).map((c) => `${Math.floor((c.used / c.max) * 100)}% of cap`).join(', '),
  ]);
  const width = (column: number, least = 0): number => Math.max(least, ...rows.map((row) => row[column]!.length));
  const [id, a, at, c, ct, path, size] = [width(0), width(1), width(2), width(3), width(4), width(5), width(6)];
  // Each heading covers a size and its estimate.
  const [always, conditional] = [Math.max(a + 2 + at, 6), Math.max(c + 2 + ct, 11)];
  const lines = [
    safe(style, `${repoName}   started at: ${launchDir === '.' ? './' : launchDir}   scope: ${scope}`),
    '',
    paint(style, 'bold', `  ${' '.repeat(id)}    ${'ALWAYS'.padEnd(always)}    ${'CONDITIONAL'.padEnd(conditional)}    LARGEST ALWAYS-ON FILE`),
    ...rows.map((r) => {
      const first = `${r[1]!.padStart(a)}  ${r[2]!.padStart(at)}`.padEnd(always);
      const second = `${r[3]!.padStart(c)}  ${r[4]!.padStart(ct)}`.padEnd(conditional);
      return `  ${r[0]!.padEnd(id)}    ${first}    ${second}    ${r[5]!.padEnd(path)}  ${r[6]!.padStart(size)}  ${r[7]}`.trimEnd();
    }),
    '',
    '~ marks tokens: bytes / 4, an estimate. Bytes are exact.',
  ];
  return `${lines.join('\n')}\n`;
}
