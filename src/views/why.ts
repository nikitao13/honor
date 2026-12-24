import type { ToolSpec } from '../core/types.ts';
import { assumptionsIn, type Compiled, type LineFate, type Match, type WhyResult } from '../core/why.ts';
import { cap, explain, header, symbol, tone } from './compile.ts';
import { assumptionLink, count, paint, type Style, safe } from './style.ts';

const SHOWN = 100;

/** The line, or the part around the match when it is long. */
function excerpt({ text, at }: Match): string {
  const line = text.replace(/^\ufeff/, '').trim();
  if (line.length <= SHOWN) return line;
  const start = Math.max(0, Math.min(at - 30, text.length - SHOWN));
  // Whole characters only: do not start or end inside a surrogate pair.
  const part = text.slice(start, start + SHOWN).replace(/^[\udc00-\udfff]|[\ud800-\udbff]$/g, '').trim();
  return `${start > 0 ? '...' : ''}${part}${start + SHOWN < text.length ? '...' : ''}`;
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

export function whyText({ matches, filesSearched }: WhyResult, query: string, compiled: Compiled[], repoName: string, style: Style): string {
  const clean = (text: string) => safe(style, text);
  const files = (n: number) => `${count(n)} instruction file${n === 1 ? '' : 's'}`;
  if (matches.length === 0) return `No match for "${clean(query)}" in the ${files(filesSearched)} found.\n`;

  const specs = new Map<string, ToolSpec>(compiled.map((c) => [c.spec.id, c.spec]));
  const width = Math.max(...[...specs.keys()].map((id) => id.length)) + 2;
  const lines = [header(compiled[0]!.result, repoName, style)];
  for (const match of matches) {
    lines.push('', `${paint(style, 'bold', `${clean(match.path)}:${match.line}`)}   "${clean(excerpt(match))}"`);
    for (const fate of match.tools) {
      const name = specs.get(fate.tool)!.name;
      const why = reason(fate, name);
      const kind = fate.lost ? 'loss' : fate.unit?.reason.kind;
      const status = fate.status === null
        ? paint(style, 'dim', '- not read')
        : paint(style, tone(fate.status, kind), `${symbol(fate.status, style)} ${why ? fate.status.padEnd(11) : fate.status}`);
      lines.push(`  ${fate.tool.padEnd(width)}${status}${why ? `  ${clean(why)}` : ''}`);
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
    loaded.length > 0 ? `Loaded by ${loaded.join(', ')}.` : specs.size === 1 ? 'Not loaded.' : 'No tool loads it.',
    partly.length > 0 ? `Partly loaded by ${partly.join(', ')}.` : '',
    conditional.length > 0 ? `Conditional for ${conditional.join(', ')}.` : '',
  ];
  lines.push('', summary.filter(Boolean).join(' '));
  for (const { id, claim } of assumptionsIn(matches, compiled)) lines.push(`assumed (${id}): ${clean(claim)} ${assumptionLink(id)}`);
  for (const note of new Set(compiled.flatMap((c) => c.result.notes))) lines.push(`note: ${clean(note)}`);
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
