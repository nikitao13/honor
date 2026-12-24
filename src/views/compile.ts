import type { CompiledContext, ContextUnit, ToolSpec } from '../core/types.ts';
import { bytes, count, paint, type Style, safe, type Tone, tokens } from './style.ts';

const SYMBOLS = {
  LOADED: ['●', '*'], TRUNCATED: ['▲', '!'], CONDITIONAL: ['◐', '?'], DROPPED: ['✖', 'x'],
} as const;

const INDENT = ' '.repeat(17);

/** Null when the status already says everything. */
function explain(unit: ContextUnit, tool: string): string | null {
  const { code, params } = unit.reason;
  const cap = () => `${bytes(Number(params.max))} cap, ${bytes(Number(params.usedBefore))} already used`;
  switch (code) {
    case 'user-file':
    case 'on-walk':
      return null;
    case 'cut': {
      const cut = unit.truncation!;
      return `cut at line ${count(cut.cutLine)} of ${count(cut.totalLines)}: ${cap()}${cut.splitsCharacter ? '; splits a character' : ''}`;
    }
    case 'needs-launch-dir': return `loads only if ${tool} is started in or below ${params.launchDir}/`;
    case 'overridden': return `by design: replaced by ${params.winner}`;
    case 'blank': return 'by design: the file is blank';
    case 'not-on-launch-path': return `by design: not on the launch path; try --cwd ${params.launchDir}`;
    case 'untrusted': return `by design: your ${tool} config marks this project as untrusted`;
    case 'disabled': return `by design: project files are turned off in your ${tool} config`;
    case 'blank-shadow': return `lost: hidden by ${params.winner}, which is blank`;
    case 'over-budget': return `lost: ${cap()}`;
    case 'unreadable': return 'lost: the file cannot be read';
    case 'sibling-unreadable': return `lost: ${params.cause} cannot be read, so ${tool} loads no project files`;
  }
}

function tone(unit: ContextUnit): Tone {
  if (unit.status === 'LOADED') return 'good';
  if (unit.status === 'TRUNCATED') return 'warn';
  if (unit.status === 'CONDITIONAL') return 'info';
  return unit.reason.kind === 'loss' ? 'bad' : 'dim';
}

export function compileText(results: { spec: ToolSpec; result: CompiledContext }[], repoName: string, style: Style): string {
  const clean = (text: string) => safe(style, text);
  const { launchDir, target, scope } = results[0]!.result.scenario;
  const started = launchDir === '.' ? './' : launchDir;
  const lines = [`${clean(repoName)}   started at: ${clean(started)}   target: ${clean(target ?? 'none')}   scope: ${scope}`];

  for (const { spec, result } of results) {
    const rows = result.units.map((unit) => {
      const status = `${SYMBOLS[unit.status][style.ascii ? 1 : 0]} ${unit.status.padEnd(12)}`;
      const shown = unit.order === null ? unit.file : unit.loaded;
      const size = unit.status === 'TRUNCATED' ? `${count(shown.bytes)} of ${bytes(unit.file.bytes)}` : bytes(shown.bytes);
      const estimate = unit.status === 'DROPPED' ? '-' : tokens(shown.estTokens);
      return { unit, status, path: clean(unit.path), size, estimate };
    });
    const width = (pick: (row: (typeof rows)[number]) => string, least: number) => Math.max(least, ...rows.map((r) => pick(r).length));
    const pathWidth = width((r) => r.path, 30);
    const sizeWidth = width((r) => r.size, 10);
    const estimateWidth = width((r) => r.estimate, 7);

    const name = result.tool.name.toUpperCase();
    const { always } = result.totals;
    const total = `always ${bytes(always.bytes)}  ${tokens(always.estTokens)} tok`;
    const rowWidth = 2 + 14 + 1 + 9 + pathWidth + 2 + sizeWidth + 2 + estimateWidth;
    lines.push('', paint(style, 'bold', name) + ' '.repeat(Math.max(2, rowWidth - name.length - total.length)) + total);

    if (rows.length === 0) {
      lines.push(`  nothing found; looks for ${spec.slots.flatMap((s) => s.names).join(', ')}`);
    }
    for (const { unit, status, path, size, estimate } of rows) {
      lines.push(
        `  ${paint(style, tone(unit), status)} ${unit.scope.padEnd(9)}${path.padEnd(pathWidth)}  ${size.padStart(sizeWidth)}  ${estimate.padStart(estimateWidth)}`,
      );
      const why = explain(unit, result.tool.name);
      if (why) lines.push(INDENT + paint(style, 'dim', clean(why)));
    }
    for (const note of result.notes) lines.push(`  note: ${clean(note)}`);
    for (const what of result.notInspectable) lines.push(`  not checked: ${clean(what)}`);
  }

  lines.push('', '~tok = bytes / 4, an estimate. Bytes are exact.');
  return `${lines.join('\n')}\n`;
}
