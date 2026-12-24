import { parse } from 'yaml';

// The closing marker does not have to be on a line of its own.
const BLOCK = /^---\s*\n([\s\S]*?)---\s*\n?/;
const NEEDS_QUOTES = /[{}[\]*&#!|>%@`]|: /;

/** Characters taken up by frontmatter at the start of the text. */
export const frontmatterEnd = (text: string): number => BLOCK.exec(text)?.[0].length ?? 0;

/** Values that YAML would reject, such as `paths: *.ts`, are quoted and tried again. */
function repaired(yaml: string): string {
  return yaml
    .split('\n')
    .map((line) => {
      const [, key, value] = /^([a-zA-Z_-]+):\s+(.+)$/.exec(line) ?? [];
      if (!key || !value || /^(".*"|'.*')$/.test(value) || !NEEDS_QUOTES.test(value)) return line;
      return `${key}: "${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
    })
    .join('\n');
}

export function frontmatterValue(text: string, key: string): unknown {
  const block = BLOCK.exec(text)?.[1];
  if (!block) return undefined;
  for (const yaml of [block, repaired(block)]) {
    try {
      const fields: unknown = parse(yaml, { logLevel: 'silent' });
      return typeof fields === 'object' && fields !== null && !Array.isArray(fields)
        ? (fields as Record<string, unknown>)[key]
        : undefined;
    } catch { /* try the repaired version, then give up */ }
  }
  return undefined;
}

const splitCommas = (text: string): string[] => {
  const out = [''];
  let depth = 0;
  for (const char of text) {
    if (char === '{') depth++;
    if (char === '}') depth--;
    if (char === ',' && depth === 0) out.push('');
    else out[out.length - 1] += char;
  }
  return out.map((part) => part.trim()).filter(Boolean);
};

const MAX_EXPANDED = 1000;

function expandBraces(pattern: string): string[] {
  const done: string[] = [];
  const pending = [pattern];
  while (pending.length > 0) {
    if (pending.length + done.length > MAX_EXPANDED) return [pattern];
    const next = pending.shift()!;
    const [, before, inside, after] = /^([^{]*)\{([^}]+)\}(.*)$/.exec(next) ?? [];
    if (inside === undefined) done.push(next);
    else pending.unshift(...inside.split(',').map((option) => `${before}${option.trim()}${after}`));
  }
  return done;
}

/** Null when the value does not limit the file to certain paths. */
export function patternsFrom(value: unknown): string[] | null {
  const flat = (v: unknown): string[] =>
    Array.isArray(v) ? v.flatMap(flat) : typeof v === 'string' ? splitCommas(v).flatMap(expandBraces) : [];
  const patterns = flat(value).map((p) => (p.endsWith('/**') ? p.slice(0, -3) : p)).filter(Boolean);
  return patterns.length === 0 || patterns.every((p) => p === '**') ? null : patterns;
}
