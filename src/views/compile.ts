import type { CompiledContext, ContextUnit, LoadStatus, Reason, ToolSpec } from '../core/types.ts';
import { assumptionLink, bytes, count, paint, type Style, safe, type Tone, tokens } from './style.ts';

const SYMBOLS = {
  LOADED: ['●', '*'], TRUNCATED: ['▲', '!'], CONDITIONAL: ['◐', '?'], DROPPED: ['✖', 'x'],
} as const;

const INDENT = ' '.repeat(17);

export const symbol = (status: LoadStatus, style: Style): string => SYMBOLS[status][style.ascii ? 1 : 0];

export const cap = ({ max, usedBefore }: { max: number; usedBefore: number }): string =>
  `${bytes(max)} cap, ${bytes(usedBefore)} already used`;

/** Null when the status already says everything. */
export function explain(unit: ContextUnit, tool: string): string | null {
  const { code, params } = unit.reason;
  const from = unit.importedFrom;
  const cameFrom = from && `imported by ${from.path}, line ${from.line}`;
  const budget = () => cap({ max: Number(params.max), usedBefore: Number(params.usedBefore) });
  switch (code) {
    case 'user-file':
    case 'on-walk':
      return cameFrom ?? null;
    case 'imported': return `${cameFrom}${unit.status === 'CONDITIONAL' ? ', and loads only when that file does' : ''}`;
    case 'config-listed': return `listed in your ${tool} config`;
    case 'remote-url': return `remote URL in your ${tool} config; honor never fetches from the network`;
    case 'on-read': return unit.status === 'LOADED' ? 'loads when the target is read' : `loads when ${tool} reads a file in ${params.dir}/`;
    case 'glob-match': return `loads when the target is read: it matches ${params.patterns}`;
    case 'needs-target': return `loads when ${tool} reads a file matching ${params.patterns}`;
    case 'agent-decides': return `the model chooses whether to read it from its description; ${tool} never adds it by itself`;
    case 'manual-only': return `${tool} adds it only when someone @-mentions it; it has no globs and is not always applied`;
    case 'needs-approval': return `${cameFrom ?? `links to ${params.to}`}; it is outside the launch folder, so ${tool} asks first`;
    case 'cut-on-read': {
      const cut = unit.truncation!;
      return `cut near line ${count(cut.cutLine)} of ${count(cut.totalLines)}: ${tool} keeps at most ${count(cut.max)} characters of a file loaded this way`;
    }
    case 'cut': {
      const cut = unit.truncation!;
      return `cut at line ${count(cut.cutLine)} of ${count(cut.totalLines)}: ${budget()}${cut.splitsCharacter ? '; splits a character' : ''}`;
    }
    case 'needs-launch-dir': return `loads only if ${tool} is started in or below ${params.launchDir}/`;
    case 'overridden': return `by design: replaced by ${params.winner}`;
    case 'blank': return 'by design: the file is blank';
    case 'not-on-launch-path': return `by design: not on the launch path; try --cwd ${params.launchDir}`;
    case 'untrusted': return `by design: your ${tool} config marks this project as untrusted`;
    case 'disabled': return params.env ? `by design: turned off by $${params.env}` : `by design: this is turned off in your ${tool} config`;
    case 'other-file-present': return `by design: ${tool} skips this because ${params.winner} exists`;
    case 'glob-no-match': return `by design: the target does not match ${params.patterns}`;
    case 'excluded': return `by design: excluded in your ${tool} config`;
    case 'already-loaded': return `by design: the same file as ${params.winner}`;
    case 'same-text': return `by design: the same text as ${params.winner}, which ${tool} already has`;
    case 'main-checkout': return 'by design: belongs to the main checkout, and this is a worktree inside it';
    case 'file-type': return `by design: ${cameFrom}, but ${tool} does not import .${params.ending} files`;
    case 'gitignored': return `by design: ${cameFrom}, but a .gitignore leaves it out, so a fresh checkout does not have it`;
    case 'missing': return from ? `lost: ${cameFrom}, but it does not exist` : `lost: listed in your ${tool} config, but it does not exist`;
    case 'linked-outside': return `by design: links to ${params.to}, outside the launch folder; ${tool} never loads such a rule ${params.because === 'patterns' ? 'if it has patterns' : 'from a folder below the launch folder'}`;
    case 'too-deep': return `lost: ${cameFrom}, more than ${params.max} imports deep`;
    case 'oversize': return `lost: larger than ${bytes(Number(params.max))}, so ${tool} skips it`;
    case 'blank-shadow': return `lost: hidden by ${params.winner}, which is blank`;
    case 'over-budget': return `lost: ${budget()}`;
    case 'unreadable': return 'lost: the file cannot be read';
    case 'sibling-unreadable': return `lost: ${params.cause} cannot be read, so ${tool} loads no project files`;
  }
}

export function tone(status: LoadStatus, kind: Reason['kind'] | undefined): Tone {
  if (status === 'LOADED') return 'good';
  if (status === 'TRUNCATED') return 'warn';
  if (status === 'CONDITIONAL') return 'info';
  return kind === 'loss' ? 'bad' : 'dim';
}

export function header({ scenario: { launchDir, target, scope } }: CompiledContext, repoName: string, style: Style): string {
  const started = launchDir === '.' ? './' : launchDir;
  return safe(style, `${repoName}   started at: ${started}   target: ${target ?? 'none'}   scope: ${scope}`);
}

export function compileText(results: { spec: ToolSpec; result: CompiledContext }[], repoName: string, style: Style): string {
  const clean = (text: string) => safe(style, text);
  const lines = [header(results[0]!.result, repoName, style)];

  for (const { spec, result } of results) {
    const rows = result.units.map((unit) => {
      const status = `${symbol(unit.status, style)} ${unit.status.padEnd(12)}`;
      const shown = unit.order === null ? unit.file : unit.loaded;
      const unknownSize = unit.reason.code === 'missing' || unit.reason.code === 'remote-url';
      const size = unknownSize ? '-' : unit.status === 'TRUNCATED' ? `${count(shown.bytes)} of ${bytes(unit.file.bytes)}` : bytes(shown.bytes);
      const estimate = unit.status === 'DROPPED' || unit.reason.code === 'remote-url' ? '-' : tokens(shown.estTokens);
      return { unit, status, path: clean(unit.path), size, estimate };
    });
    const width = (pick: (row: (typeof rows)[number]) => string, least: number) => Math.max(least, ...rows.map((r) => pick(r).length));
    const pathWidth = width((r) => r.path, 30);
    const sizeWidth = width((r) => r.size, 10);
    const estimateWidth = width((r) => r.estimate, 7);

    const name = result.tool.name.toUpperCase();
    const { always, onRead } = result.totals;
    const reading = onRead.bytes > 0 ? `, target adds ${bytes(onRead.bytes)}` : '';
    const total = `always ${bytes(always.bytes)}  ${tokens(always.estTokens)} tok${reading}`;
    const rowWidth = 2 + 14 + 1 + 9 + pathWidth + 2 + sizeWidth + 2 + estimateWidth;
    lines.push('', paint(style, 'bold', name) + ' '.repeat(Math.max(2, rowWidth - name.length - total.length)) + total);

    if (rows.length === 0) {
      lines.push(`  nothing found; looks for ${spec.slots.flatMap((s) => (s.folder ? [`${s.folder.path}/*${s.folder.ending}`] : s.names)).join(', ')}`);
    }
    for (const { unit, status, path, size, estimate } of rows) {
      lines.push(
        `  ${paint(style, tone(unit.status, unit.reason.kind), status)} ${unit.scope.padEnd(9)}${path.padEnd(pathWidth)}  ${size.padStart(sizeWidth)}  ${estimate.padStart(estimateWidth)}`,
      );
      const why = explain(unit, result.tool.name);
      if (why) lines.push(INDENT + paint(style, 'dim', clean(why)));
      if (unit.caveat) {
        const { chars, min, max } = unit.caveat.params;
        lines.push(INDENT + paint(style, 'dim', `may be cut: it has ${count(chars!)} characters, and the limit is ${count(min!)} to ${count(max!)} depending on the model`));
      }
    }
    for (const id of result.assumptions) {
      const fact = Object.values(spec.facts).find((f) => f.assumption === id)!;
      lines.push(`  assumed (${id}): ${clean(fact.claim)} ${assumptionLink(id)}`);
    }
    for (const note of result.notes) lines.push(`  note: ${clean(note)}`);
    for (const what of result.notInspectable) lines.push(`  not checked: ${clean(what)}`);
  }

  lines.push('', '~tok = bytes / 4, an estimate. Bytes are exact.');
  return `${lines.join('\n')}\n`;
}
