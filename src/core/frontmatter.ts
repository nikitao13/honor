import { isScalar, parseDocument, visit } from 'yaml';

// The closing marker does not have to be on a line of its own.
// The first group takes all white space at once and never gives any back, or many blank lines take quadratic time.
const BLOCK = /^---(?=(\s*\n))\1([\s\S]*?)---\s*\n?/;
/** An opening marker followed by a key, but no closing marker. A blank line can match in one way only, or many of them take forever. */
const UNCLOSED = /^---[ \t]*\r?\n(?:[^\S\n]*\n)*[a-zA-Z_-]+:\s/;
/** For tools that want each marker alone on its line. Lines before the first may be blank. */
const OWN_LINES = /^(?=(\s*))\1---[ \t]*\r?\n(?:([\s\S]*?)\r?\n)?---[ \t]*(?:\r?\n|$)/;
const NEEDS_QUOTES = /[{}[\]*&#!|>%@`]|: /;

/** Characters taken up by frontmatter at the start of the text. */
export const frontmatterEnd = (text: string, ownLines = false): number => (ownLines ? OWN_LINES : BLOCK).exec(text)?.[0].length ?? 0;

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

/** Throws when the text is not valid. The library compares each key with all others, so keys that are there twice are found here. */
function parseYaml(yaml: string): unknown {
  const doc = parseDocument(yaml, { logLevel: 'error', uniqueKeys: false });
  if (doc.errors.length > 0) throw doc.errors[0]!;
  visit(doc, {
    Map(_, { items }) {
      const keys = new Set<unknown>();
      for (const { key } of items) {
        if (!isScalar(key)) continue;
        if (keys.has(key.value)) throw new Error('a key is there twice');
        keys.add(key.value);
      }
    },
  });
  return doc.toJS();
}

export interface Frontmatter {
  /** 'bad': meant as frontmatter, but no tool could parse it. */
  state: 'none' | 'ok' | 'bad';
  fields: Record<string, unknown>;
}

export function readFrontmatter(text: string, ownLines = false): Frontmatter {
  const block = (ownLines ? OWN_LINES : BLOCK).exec(text)?.[2];
  if (block === undefined) return { state: UNCLOSED.test(text) ? 'bad' : 'none', fields: {} };
  for (const yaml of [block, repaired(block)]) {
    try {
      const fields = parseYaml(yaml);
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
/** Characters in all expanded patterns together. */
const MAX_EXPANDED_LENGTH = 1_000_000;

function expandBraces(pattern: string): string[] {
  const done: string[] = [];
  const pending = [pattern];
  while (pending.length > 0) {
    if (pending.length + done.length > MAX_EXPANDED) return [pattern];
    const next = pending.shift()!;
    const [, before, inside, after] = /^([^{]*)\{([^}]+)\}(.*)$/.exec(next) ?? [];
    if (inside === undefined) done.push(next);
    else {
      const options = inside.split(',');
      const count = options.length + pending.length + done.length;
      if (count > MAX_EXPANDED || count * pattern.length > MAX_EXPANDED_LENGTH) return [pattern];
      pending.unshift(...options.map((option) => `${before}${option.trim()}${after}`));
    }
  }
  return done;
}

/** Each pattern as written, with what it stands for. */
export function patternEntries(value: unknown): { raw: string; expanded: string[] }[] {
  // An alias in YAML can put a list inside itself.
  const open = new Set<unknown>();
  const flat = (v: unknown): string[] => {
    if (typeof v === 'string') return splitCommas(v);
    if (!Array.isArray(v) || open.has(v)) return [];
    open.add(v);
    const out = v.flatMap(flat);
    open.delete(v);
    return out;
  };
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
