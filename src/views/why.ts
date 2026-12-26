import type { LoadStatus, ToolSpec } from '../core/types.ts';
import { assumptionsIn, type Compiled, type LineFate, type Match, type WhyResult } from '../core/why.ts';
import { cap, explain, header, symbol, tone } from './compile.ts';
import {
  assumptionLink,
  chrome,
  count,
  displayPath,
  formatPath,
  frameEnd,
  highlightMatch,
  metaSep,
  paint,
  pathBudget,
  rail,
  safe,
  type Style,
  type ViewContext,
} from './style.ts';

const SHOWN = 100;

const STATUS_WORD: Record<LoadStatus, string> = {
  LOADED: 'loaded',
  TRUNCATED: 'truncated',
  CONDITIONAL: 'conditional',
  DROPPED: 'dropped',
};

/** The line, or the part around the match when it is long, bounded by `maxLen`. */
function excerpt({ text, at }: Match, maxLen = SHOWN, ascii = false): string {
  const limit = Math.max(24, maxLen);
  const ellipsis = ascii ? '...' : '…';
  const line = text.replace(/^\ufeff/, '').trim();
  if (line.length <= limit) return line;
  const start = Math.max(0, Math.min(at - Math.floor(limit / 3), text.length - limit));
  // Whole characters only: do not start or end inside a surrogate pair.
  const part = text.slice(start, start + limit).replace(/^[\udc00-\udfff]|[\ud800-\udbff]$/g, '').trim();
  return `${start > 0 ? ellipsis : ''}${part}${start + limit < text.length ? ellipsis : ''}`;
}

function reason(fate: LineFate, name: string): string | null {
  const { unit, status, lost } = fate;
  if (!unit) return null;
  if (lost === 'cut') {
    const cut = unit.truncation!;
    const limit = cut.unit === 'bytes' ? ` (${cap(cut)})` : '';
    return status === 'TRUNCATED' ? `partly lost: the cut falls inside this text${limit}` : `lost: past the cut at line ${count(cut.cutLine)}${limit}`;
  }
  if (lost === 'removed') {
    return `${status === 'TRUNCATED' ? 'partly lost' : 'lost'}: ${name} removes comments, frontmatter and outer blank space before loading`;
  }
  // The file is cut further down, which does not matter to this line.
  const why = unit.status === 'TRUNCATED' ? null : explain(unit, name);
  if (!fate.mayBeCut) return why;
  const { min, max } = unit.caveat!.params;
  return `${why ? `${why}; ` : ''}may be cut: the limit is ${count(min!)} to ${count(max!)} characters, depending on the model`;
}

/** Key identifying whether two matches in the same file have identical tool fates and explanations. */
function fateSignature(match: Match, specs: Map<string, ToolSpec>): string {
  return match.tools
    .map((f) => `${f.tool}:${f.status ?? 'none'}:${f.lost ?? ''}:${reason(f, specs.get(f.tool)!.name) ?? ''}`)
    .join('|');
}

export function whyText(
  { matches, filesSearched }: WhyResult,
  query: string,
  compiled: Compiled[],
  repoName: string,
  style: Style,
  ctx?: ViewContext,
): string {
  const clean = (text: string) => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const files = (n: number) => `${count(n)} instruction file${n === 1 ? '' : 's'}`;
  if (matches.length === 0) return `No match for "${clean(query)}" in the ${files(filesSearched)} found.\n`;

  const specs = new Map<string, ToolSpec>(compiled.map((item) => [item.spec.id, item.spec]));
  const shortName = (id: string) => specs.get(id)!.short;
  const lines = [header(compiled[0]!.result, repoName, style)];

  // Group matches by file, then cluster lines with identical tool fates so repetitive tool blocks collapse.
  const byFile = new Map<string, Match[]>();
  for (const match of matches) {
    const list = byFile.get(match.path);
    if (list) list.push(match);
    else byFile.set(match.path, [match]);
  }

  const maxExcerpt = ctx?.columns && Number.isFinite(ctx.columns) ? Math.min(SHOWN, Math.max(24, ctx.columns - 14)) : SHOWN;

  for (const [filePath, fileMatches] of byFile) {
    // Partition into clusters with identical tool fates while keeping line order.
    const clusters: { sig: string; items: Match[] }[] = [];
    for (const m of fileMatches) {
      const sig = fateSignature(m, specs);
      const existing = clusters.find((cl) => cl.sig === sig);
      if (existing) existing.items.push(m);
      else clusters.push({ sig, items: [m] });
    }

    const shownFile = displayPath(filePath, ctx);
    for (const cluster of clusters) {
      const single = cluster.items.length === 1;
      const headLine = single ? cluster.items[0]!.line : null;
      const loc = formatPath(shownFile, style, { line: headLine, maxWidth: pathBudget(ctx?.columns, 3, 0) });
      const activeCount = cluster.items[0]!.tools.filter((f) => f.status === 'LOADED' || f.status === 'TRUNCATED').length;
      const headTone = activeCount > 0 ? 'good' : cluster.items[0]!.tools.some((f) => f.status === 'CONDITIONAL') ? 'info' : 'warn';
      lines.push(rail(style), `${paint(style, headTone, c.step)}  ${loc}`);

      const lineNumWidth = single ? 0 : Math.max(...cluster.items.map((m) => `L${m.line}`.length));
      for (const m of cluster.items) {
        const snippet = clean(excerpt(m, maxExcerpt - lineNumWidth, style.ascii));
        const highlighted = highlightMatch(style, snippet, clean(query));
        if (single) {
          lines.push(rail(style, `${paint(style, 'gray', '"')}${highlighted}${paint(style, 'gray', '"')}`));
        } else {
          const tag = paint(style, 'info', `L${m.line}`.padEnd(lineNumWidth));
          lines.push(rail(style, `${tag}  ${highlighted}`));
        }
      }

      const fates = cluster.items[0]!.tools;
      const active = fates.filter((f) => f.status !== null);
      const unread = fates.filter((f) => f.status === null);
      const width = active.length > 0 ? Math.max(...active.map((f) => shortName(f.tool).length)) : 0;

      for (const fate of active) {
        const name = specs.get(fate.tool)!.name;
        const why = reason(fate, name);
        const kind = fate.lost ? 'loss' : fate.unit?.reason.kind;
        const statusTone = tone(fate.status!, kind);
        const glyph = paint(style, statusTone, symbol(fate.status!, style));
        const toolLabel = statusTone === 'dim'
          ? paint(style, 'gray', shortName(fate.tool).padEnd(width))
          : paint(style, 'bold', shortName(fate.tool).padEnd(width));
        const statusText = paint(style, statusTone === 'dim' ? 'gray' : statusTone, STATUS_WORD[fate.status!]);
        const trail = why ? `${paint(style, 'gray', sep)}${paint(style, 'gray', clean(why))}` : '';
        lines.push(rail(style, `${glyph} ${toolLabel}  ${statusText}${trail}`));
      }
      if (unread.length > 0) {
        const names = unread.map((f) => shortName(f.tool)).join(', ');
        lines.push(rail(style, paint(style, 'gray', `- not read: ${names}`)));
      }
    }
  }

  const withStatus = (...wanted: LineFate['status'][]) =>
    [...specs.keys()].filter((id) => matches.some((m) => m.tools.some((t) => t.tool === id && wanted.includes(t.status))));
  const loaded = withStatus('LOADED');
  const partly = withStatus('TRUNCATED').filter((id) => !loaded.includes(id));
  const conditional = withStatus('CONDITIONAL').filter((id) => !loaded.includes(id) && !partly.includes(id));
  const places = new Set(matches.map((m) => m.path)).size;
  const summary = [
    `${count(matches.length)} match${matches.length === 1 ? '' : 'es'} in ${files(places).replace('instruction ', '')}.`,
    loaded.length > 0 ? `Loaded by ${loaded.map(shortName).join(', ')}.` : specs.size === 1 ? 'Not loaded.' : 'No tool loads it.',
    partly.length > 0 ? `Partly loaded by ${partly.map(shortName).join(', ')}.` : '',
    conditional.length > 0 ? `Conditional for ${conditional.map(shortName).join(', ')}.` : '',
  ];
  lines.push(rail(style));
  for (const { id, claim } of assumptionsIn(matches, compiled)) lines.push(rail(style, paint(style, 'gray', `assumed (${id}): ${clean(claim)} ${assumptionLink(id)}`)));
  for (const note of new Set(compiled.flatMap((c) => c.result.notes))) lines.push(rail(style, paint(style, 'gray', `note: ${clean(note)}`)));
  lines.push(frameEnd(style, summary.filter(Boolean).join(' ')));
  return `${lines.join('\n')}\n`;
}

/** Text from outside the repo, such as personal files, stays out of the JSON. */
export function whyJson({ matches, filesSearched }: WhyResult, compiled: Compiled[]) {
  return {
    filesSearched,
    matches: matches.map(({ path, line, outsideRepo, text, tools }) => ({
      path,
      line,
      outsideRepo,
      ...(!outsideRepo && { text }),
      tools: tools.map(({ tool, status, lost, mayBeCut, unit }) => ({
        tool,
        status,
        ...(lost && { lost }),
        ...(mayBeCut && { mayBeCut }),
        ...(unit && { fileStatus: unit.status, when: unit.when, reason: unit.reason }),
        ...(unit?.truncation && { truncation: unit.truncation }),
        ...(unit?.importedFrom && { importedFrom: unit.importedFrom }),
      })),
    })),
    assumptions: assumptionsIn(matches, compiled).map((a) => a.id),
    notes: [...new Set(compiled.flatMap((c) => c.result.notes))],
  };
}
