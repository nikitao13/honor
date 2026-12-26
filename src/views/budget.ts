import type { CompiledContext, ContextUnit, ToolSpec } from '../core/types.ts';
import type { Compiled } from '../core/why.ts';
import {
  bytes,
  chrome,
  displayPath,
  formatPath,
  frameEnd,
  frameTop,
  metaSep,
  paint,
  pathBudget,
  rail,
  section,
  type Style,
  tokens,
  type ViewContext,
} from './style.ts';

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

export function budgetWorstText(worst: WorstEntry[], tools: ToolSpec[], repoName: string, style: Style, ctx?: ViewContext): string {
  const sep = metaSep(style);
  const scope = worst[0]?.contexts[0]?.scenario.scope ?? 'all';
  const rows = budgetWorstJson(worst).map((r, i) => ({
    tool: tools[i]!.short,
    dir: r.launchDir === '.' ? './' : displayPath(r.launchDir, ctx),
    alwaysBytes: bytes(r.always.bytes),
    alwaysTok: tokens(r.always.estTokens),
    atRoot: bytes(r.atRoot.bytes),
    hasFiles: r.always.bytes > 0,
  }));
  const idW = Math.max(...rows.map((r) => r.tool.length));
  const lines = [
    frameTop(style, repoName, `worst launch folder of ${worst.length} checked${sep}scope: ${scope}`),
    rail(style),
    section(style, 'Heaviest launch folder per tool'),
  ];
  for (const r of rows) {
    const glyph = r.hasFiles ? paint(style, 'good', style.ascii ? '+' : '✓') : paint(style, 'dim', style.ascii ? '-' : '○');
    const meta = `always ${r.alwaysBytes} (${r.alwaysTok})${sep}at root ${r.atRoot}`;
    const maxDir = pathBudget(ctx?.columns, 3 + 2 + idW + 2, 2 + meta.length);
    const dirText = r.dir === './' ? paint(style, 'bold', './') : formatPath(r.dir, style, { maxWidth: maxDir });
    lines.push(rail(style, `${glyph} ${paint(style, 'bold', r.tool.padEnd(idW))}  ${dirText}  ${paint(style, 'dim', meta)}`));
  }
  lines.push(rail(style), frameEnd(style, '~ marks tokens: bytes / 4, an estimate. Bytes are exact.'));
  return `${lines.join('\n')}\n`;
}

export function budgetText(results: Compiled[], repoName: string, style: Style, ctx?: ViewContext): string {
  const { launchDir, scope } = results[0]!.result.scenario;
  const sep = metaSep(style);
  const c = chrome(style);
  const rows = budgetJson(results.map((r) => r.result)).map(({ always, conditional, largest: top, caps }, i) => {
    const capPcts = caps.filter((cap) => cap.max > 0).map((cap) => Math.floor((cap.used / cap.max) * 100));
    const nearCap = capPcts.some((pct) => pct >= 85);
    return {
      tool: results[i]!.spec.short,
      alwaysBytes: bytes(always.bytes),
      alwaysTok: tokens(always.estTokens),
      condBytes: bytes(conditional.bytes),
      condTok: tokens(conditional.estTokens),
      topPath: top ? displayPath(top.path, ctx) : null,
      topBytes: top ? bytes(top.bytes) : '',
      caps: capPcts.map((pct) => `${pct}% of cap`).join(', '),
      hasFiles: always.bytes > 0,
      nearCap,
    };
  });
  const idW = Math.max(...rows.map((r) => r.tool.length));
  const aW = Math.max(...rows.map((r) => r.alwaysBytes.length));
  const atW = Math.max(...rows.map((r) => r.alwaysTok.length));
  const cW = Math.max(...rows.map((r) => r.condBytes.length));
  const ctW = Math.max(...rows.map((r) => r.condTok.length));
  const alwaysW = Math.max(aW + 2 + atW, 6);
  const condW = Math.max(cW + 2 + ctW, 11);

  const headerLine = `  ${' '.repeat(idW)}  ${'ALWAYS'.padEnd(alwaysW)}  ${'CONDITIONAL'.padEnd(condW)}  LARGEST`;
  const ruleW = Math.min(headerLine.length + 12, Number.isFinite(ctx?.columns) ? Math.max(36, ctx!.columns! - 3) : headerLine.length + 12);
  const lines = [
    frameTop(style, repoName, `started at: ${launchDir === '.' ? './' : launchDir}${sep}scope: ${scope}`),
    rail(style),
    rail(style, paint(style, 'dim', headerLine)),
    rail(style, paint(style, 'dim', c.rule.repeat(ruleW))),
  ];

  for (const r of rows) {
    const glyph = r.nearCap
      ? paint(style, 'warn', style.ascii ? '!' : '▲')
      : r.hasFiles
        ? paint(style, 'good', style.ascii ? '+' : '✓')
        : paint(style, 'dim', style.ascii ? '-' : '○');
    const alwaysCol = `${r.alwaysBytes.padStart(aW)}  ${r.alwaysTok.padStart(atW)}`.padEnd(alwaysW);
    const condCol = `${r.condBytes.padStart(cW)}  ${r.condTok.padStart(ctW)}`.padEnd(condW);
    const tailParts = [
      ...(r.topBytes ? [r.topBytes] : []),
      ...(r.caps ? [r.caps] : []),
    ];
    const tailPlain = tailParts.join(sep);
    const prefixLen = 3 + 2 + idW + 2 + alwaysW + 2 + condW + 2;
    const maxPath = pathBudget(ctx?.columns, prefixLen, tailPlain ? 2 + tailPlain.length : 0);
    const largestPart = r.topPath
      ? `${formatPath(r.topPath, style, { maxWidth: maxPath })}${tailPlain ? `  ${paint(style, r.nearCap ? 'warn' : 'dim', tailPlain)}` : ''}`
      : `${paint(style, 'dim', 'loads nothing')}${tailPlain ? `  ${paint(style, 'dim', tailPlain)}` : ''}`;
    lines.push(rail(style, `${glyph} ${paint(style, 'bold', r.tool.padEnd(idW))}  ${alwaysCol}  ${paint(style, 'dim', condCol)}  ${largestPart}`));
  }
  lines.push(rail(style), frameEnd(style, '~ marks tokens: bytes / 4, an estimate. Bytes are exact.'));
  return `${lines.join('\n')}\n`;
}
