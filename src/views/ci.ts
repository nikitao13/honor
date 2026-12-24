import type { Diagnostic, Severity } from '../lint/types.ts';
import { RULES } from '../lint/types.ts';

export interface CiData {
  diagnostics: Diagnostic[];
  notes: string[];
}

export interface SummaryData extends CiData {
  repo: string;
  scope: string;
  tools: number;
  ignored?: number;
}

export interface SarifData extends CiData {
  version: string;
  informationUri?: string;
}

const COMMAND: Record<Severity, string> = { error: 'error', warning: 'warning', info: 'notice' };
const LEVEL: Record<Severity, 'error' | 'warning' | 'note'> = { error: 'error', warning: 'warning', info: 'note' };

/** Escapes the message part of a workflow command. */
const data = (text: string): string => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
/** Escapes a property value of a workflow command. */
const property = (text: string): string => data(text).replaceAll(':', '%3A').replaceAll(',', '%2C');

export function githubAnnotations(diagnostics: Diagnostic[], notes: string[] = []): string {
  const lines = diagnostics.map((d) => {
    const props = [`file=${property(d.path)}`, ...(d.line !== null ? [`line=${d.line}`] : []), `title=${property(`${d.rule} ${RULES[d.rule].name}`)}`];
    return `::${COMMAND[d.severity]} ${props.join(',')}::${data(`${d.message} → ${d.next}`)}`;
  });
  for (const note of notes) lines.push(`::notice title=${property('honor')}::${data(note)}`);
  return lines.length === 0 ? '' : `${lines.join('\n')}\n`;
}

const cell = (text: string): string => text.replaceAll('\\', '\\\\').replaceAll('|', '\\|').replace(/\r?\n/g, ' ');

export function githubStepSummary({ repo, scope, tools, diagnostics, notes, ignored = 0 }: SummaryData): string {
  const count = (severity: Severity): number => diagnostics.filter((d) => d.severity === severity).length;
  const [errors, warnings, info] = [count('error'), count('warning'), count('info')];
  const lines = [`## honor: ${errors > 0 ? '❌ problems found' : warnings > 0 ? '⚠️ warnings' : '✅ no problems'}`, ''];
  lines.push(`**${cell(repo)}** · ${tools} ${tools === 1 ? 'tool' : 'tools'} · scope: ${cell(scope)}`, '');
  lines.push(`${errors} errors · ${warnings} warnings · ${info} info${ignored > 0 ? ` · ${ignored} ignored` : ''}`, '');
  if (diagnostics.length > 0) {
    lines.push('| Rule | Severity | Tool | Location | Message |', '| --- | --- | --- | --- | --- |');
    for (const d of diagnostics) {
      const place = d.line === null ? d.path : `${d.path}:${d.line}`;
      lines.push(`| ${d.rule} ${cell(d.name)} | ${d.severity} | ${cell(d.tools.join(', '))} | \`${cell(place).replaceAll('`', "'")}\` | ${cell(`${d.message} → ${d.next}`)} |`);
    }
    lines.push('');
  }
  if (notes.length > 0) lines.push('### Notes', '', ...notes.map((n) => `- ${n.replace(/\r?\n/g, ' ')}`), '');
  return `${lines.join('\n')}\n`;
}

export function sarifJson({ diagnostics, version, informationUri = 'https://github.com/nikitao13/honor' }: SarifData): object {
  const ids = [...new Set(diagnostics.map((d) => d.rule))].sort();
  const rules = ids.map((id) => ({
    id,
    name: RULES[id].name,
    shortDescription: { text: RULES[id].name },
    defaultConfiguration: { level: LEVEL[RULES[id].severity] },
  }));
  const results = diagnostics.map((d) => ({
    ruleId: d.rule,
    ruleIndex: ids.indexOf(d.rule),
    level: LEVEL[d.severity],
    message: { text: `${d.message} → ${d.next}` },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: d.path },
          ...(d.line !== null && { region: { startLine: d.line } }),
        },
      },
    ],
    properties: { tool: d.tools.join(', '), tools: d.tools, launchDir: d.launchDirs?.join(', ') ?? '.', next: d.next, loss: d.loss },
  }));
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{ tool: { driver: { name: 'honor', version, informationUri, rules } }, results }],
  };
}
