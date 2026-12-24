import type { ToolSpec } from '../core/types.ts';
import type { CheckResult } from '../lint/check.ts';
import type { Diagnostic, Severity } from '../lint/types.ts';
import { assumptionLink, count, paint, plural, type Style, safe, type Tone } from './style.ts';
import type { Summary } from './summary.ts';

const LOOK: Record<Severity, { symbol: [string, string]; tone: Tone }> = {
  error: { symbol: ['✖', 'x'], tone: 'bad' },
  warning: { symbol: ['▲', '!'], tone: 'warn' },
  info: { symbol: ['·', '-'], tone: 'info' },
};
const INFO_PER_RULE = 10;

export interface CheckView extends CheckResult { specs: ToolSpec[]; scope: string; ignored: number; loads: Summary }

export const summarise = (diagnostics: Diagnostic[], ignored: number) => {
  const of = (severity: Severity) => diagnostics.filter((d) => d.severity === severity).length;
  return { errors: of('error'), warnings: of('warning'), info: of('info'), ignored };
};

const toolNames = ({ tools }: Diagnostic): string => (tools.length > 2 ? `${tools.length} tools` : tools.join(', '));

export function checkText({ diagnostics, notes, launchDirs, specs, scope, ignored, loads }: CheckView, repoName: string, style: Style): string {
  const clean = (text: string): string => safe(style, text);
  const mark = (severity: Severity, text = ''): string => {
    const { symbol, tone } = LOOK[severity];
    return paint(style, tone, `${symbol[style.ascii ? 1 : 0]}${text}`);
  };
  const arrow = style.ascii ? '->' : '→';
  const lines: string[] = [];
  const total = summarise(diagnostics, ignored);
  const hidden = ignored > 0 ? `   ${count(ignored)} ignored` : '';

  if (diagnostics.length === 0) {
    const tick = paint(style, 'good', style.ascii ? '+' : '✔');
    lines.push(`${tick} ${paint(style, 'bold', 'No problems')}  ${paint(style, 'dim', style.ascii ? '-' : '·')}  ${loads.differ ? paint(style, 'warn', loads.title) : loads.title}`);
  } else {
    lines.push(clean(`${repoName}   ${plural(specs.length, 'tool')}   scope: ${scope}`), '');
    lines.push(`${mark('error', ` ${plural(total.errors, 'error')}`)}  ${mark('warning', ` ${plural(total.warnings, 'warning')}`)}  ${mark('info', ` ${count(total.info)} info`)}${hidden}`);
  }

  const width = (list: Diagnostic[], pick: (d: Diagnostic) => string): number => Math.max(0, ...list.map((d) => pick(d).length));
  const place = (d: Diagnostic): string => clean(d.line === null ? d.path : `${d.path}:${d.line}`);

  const loud = diagnostics.filter((d) => d.severity !== 'info');
  if (loud.length > 0) lines.push('');
  const [loudName, loudTools] = [width(loud, (d) => d.name), width(loud, toolNames)];
  for (const d of loud) {
    lines.push(
      `${mark(d.severity)} ${d.rule} ${d.name.padEnd(loudName)}  ${toolNames(d).padEnd(loudTools)}  ${paint(style, 'bold', place(d))}`,
      `  ${clean(d.message)}`,
      `  ${arrow} ${clean(d.next)}`,
    );
    for (const id of d.assumptions) {
      const claim = specs.flatMap((s) => Object.values(s.facts)).find((f) => f.assumption === id)?.claim ?? '';
      lines.push(paint(style, 'dim', `  assumed (${id}): ${clean(claim)} ${assumptionLink(id)}`));
    }
    if (d.cappedBy === 'docs') lines.push(paint(style, 'dim', '  not an error: this behaviour is documented, but was not checked'));
  }

  const quiet = diagnostics.filter((d) => d.severity === 'info');
  if (quiet.length > 0) lines.push('');
  const [quietName, quietTools] = [width(quiet, (d) => d.name), width(quiet, toolNames)];
  for (const rule of new Set(quiet.map((d) => d.rule))) {
    const group = quiet.filter((d) => d.rule === rule);
    for (const d of group.slice(0, INFO_PER_RULE)) {
      lines.push(`${mark('info')} ${d.rule} ${d.name.padEnd(quietName)}  ${toolNames(d).padEnd(quietTools)}  ${place(d)}  ${paint(style, 'dim', clean(d.message))}`);
    }
    const more = group.length - INFO_PER_RULE;
    if (more > 0) lines.push(`${mark('info')} ${rule} ${count(more)} more; --json lists them all`);
  }

  if (diagnostics.length > 0) lines.push('', paint(style, loads.differ ? 'warn' : 'bold', loads.title));
  lines.push(...loads.lines, '');
  for (const note of notes) lines.push(`note: ${clean(note)}`);
  if (diagnostics.length === 0 && ignored > 0) lines.push(`${plural(ignored, 'finding')} ignored by .honorrc.json`);
  const [start, ...others] = launchDirs;
  if (start !== '.') lines.push(paint(style, 'dim', `  This is for a tool started in ${clean(start!)}/`));
  else if (others.length > 0) lines.push(paint(style, 'dim', `  Problems were looked for from ${plural(launchDirs.length, 'folder')}. The files above are for a tool started in the repo root.`));
  if (scope === 'repo') lines.push(paint(style, 'dim', '  Your personal files are left out; honor --scope all adds them.'));
  lines.push(paint(style, 'dim', '  honor --list shows every file and why'));
  return `${lines.join('\n')}\n`;
}
