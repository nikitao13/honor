import { parse } from 'yaml';

// The closing marker does not have to be on a line of its own.
const BLOCK = /^---\s*\n([\s\S]*?)---\s*\n?/;
/** An opening marker followed by a key, but no closing marker. A blank line can match in one way only, or many of them take forever. */
const UNCLOSED = /^---[ \t]*\r?\n(?:[^\S\n]*\n)*[a-zA-Z_-]+:\s/;
const NEEDS_QUOTES = /[{}[\]*&#!|>%@`]|: /;

/** Characters taken up by frontmatter at the start of the text. */
export const frontmatterEnd = (text: string): number => BLOCK.exec(text)?.[0].length ?? 0;

/** Values that YAML would reject, such as `paths: *.ts`, are quoted and tried again. */
function repaired(yaml: string): string {
  return yaml
    .split(/\r?\n/)
    .map((line) => {
      const [, key, value] = /^([a-zA-Z_-]+):\s+(.+)$/.exec(line) ?? [];
      if (!key || !value || /^(".*"|'.*')$/.test(value) || !NEEDS_QUOTES.test(value)) return line;
      return `${key}: "${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
    })
    .join('\n');
}

export interface Frontmatter {
  /** 'bad': meant as frontmatter, but no tool could parse it. */
  state: 'none' | 'ok' | 'bad';
  fields: Record<string, unknown>;
}

export function readFrontmatter(text: string): Frontmatter {
  const block = BLOCK.exec(text)?.[1];
  if (block === undefined) return { state: UNCLOSED.test(text) ? 'bad' : 'none', fields: {} };
  for (const yaml of [block, repaired(block)]) {
    try {
      const fields: unknown = parse(yaml, { logLevel: 'error' });
      const isMap = typeof fields === 'object' && fields !== null && !Array.isArray(fields);
      return { state: 'ok', fields: isMap ? (fields as Record<string, unknown>) : {} };
    } catch { /* try the repaired version, then give up */ }
  }
  return { state: 'bad', fields: {} };
}

export const frontmatterValue = (text: string, key: string): unknown => {
  const { fields } = readFrontmatter(text);
  return Object.hasOwn(fields, key) ? fields[key] : undefined;
};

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

/** Each pattern as written, with what it stands for. */
export function patternEntries(value: unknown): { raw: string; expanded: string[] }[] {
  const flat = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(flat) : typeof v === 'string' ? splitCommas(v) : []);
  return flat(value).map((raw) => ({
    raw,
    expanded: expandBraces(raw).map((p) => (p.endsWith('/**') ? p.slice(0, -3) : p)).filter(Boolean),
  }));
}

/** Null when the value does not limit the file to certain paths. */
export function patternsFrom(value: unknown): string[] | null {
  const patterns = patternEntries(value).flatMap((entry) => entry.expanded);
  return patterns.length === 0 || patterns.every((p) => p === '**') ? null : patterns;
}
