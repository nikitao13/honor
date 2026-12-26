import type { ToolSpec } from '../core/types.ts';
import type { CheckResult } from '../lint/check.ts';
import type { Diagnostic, Severity } from '../lint/types.ts';
import {
  assumptionLink,
  chrome,
  count,
  displayPath,
  dot,
  formatDir,
  formatPath,
  frameEnd,
  frameTop,
  groupByDir,
  metaSep,
  paint,
  pathBudget,
  plural,
  rail,
  safe,
  section,
  splitDir,
  subSection,
  type Style,
  type Tone,
  type ViewContext,
} from './style.ts';
import type { Summary } from './summary.ts';

const LOOK: Record<Severity, { symbol: [string, string]; tone: Tone }> = {
  error: { symbol: ['✗', 'x'], tone: 'bad' },
  warning: { symbol: ['▲', '!'], tone: 'warn' },
  info: { symbol: ['○', '-'], tone: 'info' },
};
const INFO_PER_RULE = 10;

export interface CheckView extends CheckResult { specs: ToolSpec[]; scope: string; ignored: number; loads: Summary }

export const summarise = (diagnostics: Diagnostic[], ignored: number) => {
  const of = (severity: Severity) => diagnostics.filter((d) => d.severity === severity).length;
  return { errors: of('error'), warnings: of('warning'), info: of('info'), ignored };
};

const toolNames = ({ tools }: Diagnostic): string => (tools.length > 2 ? `${tools.length} tools` : tools.join(', '));

/** Errors only. The counts of what is left out stay, so a clean line is not a lie. */
function quietText(
  diagnostics: Diagnostic[],
  style: Style,
  repoName: string,
  scope: string,
  tools: number,
  ctx?: ViewContext,
): string {
  const clean = (text: string): string => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const total = summarise(diagnostics, 0);
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const left = `${plural(total.warnings, 'warning')} and ${count(total.info)} info hidden by --quiet`;
  if (errors.length === 0) {
    const tick = paint(style, 'good', style.ascii ? '+' : '✓');
    return `${tick} ${paint(style, 'bold', 'No errors')}  ${paint(style, 'dim', `(${left})`)}\n`;
  }
  const lines = [frameTop(style, repoName, `${plural(tools, 'tool')}${sep}scope: ${scope}`), rail(style)];
  errors.forEach((d, idx) => {
    if (idx > 0) lines.push(rail(style));
    const toolsText = toolNames(d);
    const metaPlain = `${d.rule} ${d.name}${toolsText ? `${sep}${toolsText}` : ''}`;
    const metaStyled = `${paint(style, 'bad', d.rule)} ${paint(style, 'gray', `${d.name}${toolsText ? `${sep}${toolsText}` : ''}`)}`;
    const maxPath = pathBudget(ctx?.columns, 3 + 2, 2 + metaPlain.length);
    const place = formatPath(displayPath(d.path, ctx), style, { line: d.line, maxWidth: maxPath });
    lines.push(
      rail(style, `${paint(style, 'bad', style.ascii ? 'x' : '✗')} ${place}  ${metaStyled}`),
      rail(style, `  ${clean(d.message)}`),
      rail(style, `  ${paint(style, 'info', c.arrow)} ${paint(style, 'gray', clean(d.next))}`),
    );
  });
  lines.push(rail(style), frameEnd(style, `${plural(errors.length, 'error')}; ${left}`));
  return `${lines.join('\n')}\n`;
}

export interface CheckTextOptions { /** Lift the cap on info findings. */ all?: boolean; /** Show only errors. */ quiet?: boolean }

export function checkText(
  { diagnostics, notes, launchDirs, specs, scope, ignored, loads }: CheckView,
  repoName: string,
  style: Style,
  options: CheckTextOptions = {},
  ctx?: ViewContext,
): string {
  if (options.quiet) return quietText(diagnostics, style, repoName, scope, specs.length, ctx);
  const clean = (text: string): string => safe(style, text);
  const sep = metaSep(style);
  const c = chrome(style);
  const mark = (severity: Severity, text = ''): string => {
    const { symbol, tone } = LOOK[severity];
    return paint(style, tone, `${symbol[style.ascii ? 1 : 0]}${text}`);
  };
  const lines: string[] = [];
  const total = summarise(diagnostics, ignored);
  const hidden = ignored > 0 ? `  ${paint(style, 'dim', `${count(ignored)} ignored`)}` : '';

  lines.push(frameTop(style, repoName, `${plural(specs.length, 'tool')}${sep}scope: ${scope}`), rail(style));

  if (diagnostics.length === 0) {
    const tick = paint(style, 'good', style.ascii ? '+' : '✓');
    const summaryTitle = loads.differ ? paint(style, 'warn', loads.title) : loads.title;
    lines.push(`${paint(style, loads.differ ? 'warn' : 'good', c.step)}  ${tick} ${paint(style, 'bold', 'No problems')}  ${paint(style, 'dim', dot(style))}  ${summaryTitle}`);
  } else {
    const headTone: Tone = total.errors > 0 ? 'bad' : total.warnings > 0 ? 'warn' : 'info';
    const counts = `${total.errors > 0 ? mark('error', ` ${plural(total.errors, 'error')}`) : paint(style, 'dim', plural(0, 'error'))}  ${mark('warning', ` ${plural(total.warnings, 'warning')}`)}  ${mark('info', ` ${count(total.info)} info`)}${hidden}`;
    lines.push(`${paint(style, headTone, c.step)}  ${counts}`);
  }

  const loud = diagnostics.filter((d) => d.severity !== 'info');
  if (loud.length > 0) {
    lines.push(rail(style));
    loud.forEach((d, idx) => {
      if (idx > 0) lines.push(rail(style));
      const toolsText = toolNames(d);
      const sevTone = LOOK[d.severity].tone;
      const metaPlain = `${d.rule} ${d.name}${toolsText ? `${sep}${toolsText}` : ''}`;
      const metaStyled = `${paint(style, sevTone, d.rule)} ${paint(style, 'gray', `${d.name}${toolsText ? `${sep}${toolsText}` : ''}`)}`;
      const maxPath = pathBudget(ctx?.columns, 3 + 2, 2 + metaPlain.length);
      const place = formatPath(displayPath(d.path, ctx), style, { line: d.line, maxWidth: maxPath });
      lines.push(
        rail(style, `${mark(d.severity)} ${place}  ${metaStyled}`),
        rail(style, `  ${clean(d.message)}`),
        rail(style, `  ${paint(style, 'info', c.arrow)} ${paint(style, 'gray', clean(d.next))}`),
      );
      for (const id of d.assumptions) {
        const claim = specs.flatMap((s) => Object.values(s.facts)).find((f) => f.assumption === id)?.claim ?? '';
        lines.push(rail(style, paint(style, 'gray', `  assumed (${id}): ${clean(claim)} ${assumptionLink(id)}`)));
      }
      if (d.cappedBy === 'docs') lines.push(rail(style, paint(style, 'gray', '  not an error: this behaviour is documented, but was not checked')));
    });
  }

  const quiet = diagnostics.filter((d) => d.severity === 'info');
  if (quiet.length > 0) {
    lines.push(rail(style), subSection(style, 'Info', `${count(quiet.length)}`));
    for (const rule of new Set(quiet.map((d) => d.rule))) {
      const group = quiet.filter((d) => d.rule === rule);
      const shown = options.all ? group : group.slice(0, INFO_PER_RULE);
      for (const dirGroup of groupByDir(shown, (d) => displayPath(d.path, ctx))) {
        const itemIndent = dirGroup.dir !== null ? '  ' : '';
        if (dirGroup.dir !== null) {
          lines.push(rail(style, formatDir(dirGroup.dir, style, pathBudget(ctx?.columns, 3, 0))));
        }
        for (const d of dirGroup.items) {
          const shownPath = dirGroup.dir !== null ? splitDir(displayPath(d.path, ctx)).base : displayPath(d.path, ctx);
          const toolsText = toolNames(d);
          const rest = [
            d.name,
            ...(toolsText ? [toolsText] : []),
            clean(d.message),
          ].join(sep);
          const metaPlain = `${d.rule} ${rest}`;
          const metaStyled = `${paint(style, 'info', d.rule)} ${paint(style, 'gray', rest)}`;
          const maxPath = pathBudget(ctx?.columns, 3 + itemIndent.length + 2, 2 + Math.min(metaPlain.length, 32));
          const place = formatPath(shownPath, style, { line: d.line, maxWidth: maxPath });
          lines.push(rail(style, `${itemIndent}${mark('info')} ${place}  ${metaStyled}`));
        }
      }
      const more = options.all ? 0 : group.length - INFO_PER_RULE;
      if (more > 0) lines.push(rail(style, `${mark('info')} ${paint(style, 'gray', `${rule} ${count(more)} more; --json lists them all`)}`));
    }
  }

  // "The same" must not read as an all-clear beside a finding that says something is lost.
  const lost = loads.same === true && diagnostics.some((d) => d.loss);
  const title = lost ? `${loads.title}, but not everything arrives: see above` : loads.title;
  if (diagnostics.length > 0) {
    const titleTone: Tone = loads.differ || lost ? 'warn' : 'bold';
    lines.push(rail(style), section(style, title, undefined, loads.differ || lost ? 'warn' : 'good', titleTone));
  }
  for (const line of loads.lines) lines.push(rail(style, line));

  const footNotes: string[] = [];
  for (const note of notes) footNotes.push(clean(note));
  if (diagnostics.length === 0 && ignored > 0) footNotes.push(`${plural(ignored, 'finding')} ignored by .honorrc.json`);
  const [start, ...others] = launchDirs;
  if (start !== '.') footNotes.push(`This is for a tool started in ${clean(start!)}/`);
  else if (others.length > 0) footNotes.push(`Problems were looked for from ${plural(launchDirs.length, 'folder')}. The files above are for a tool started in the repo root.`);
  if (scope === 'repo') footNotes.push('Your personal files are left out; honor --scope all adds them.');

  lines.push(rail(style));
  for (const line of footNotes) lines.push(rail(style, paint(style, 'gray', line)));
  if (footNotes.length > 0) lines.push(rail(style));
  lines.push(frameEnd(style, 'honor --list shows every file and why'));
  return `${lines.join('\n')}\n`;
}
