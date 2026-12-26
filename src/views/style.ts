import { join, relative } from '../core/paths.ts';

export interface Style { ascii: boolean; colour: boolean }
export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'dim' | 'bold' | 'gray';

export interface ViewContext {
  /** Working directory to make paths relative to. */
  cwd?: string | undefined;
  /** Repo root that core paths are relative to. */
  root?: string | undefined;
  /** Available terminal width, or Infinity when piped. */
  columns?: number | undefined;
}

/** Standard 16-color ANSI codes so output automatically matches the user's terminal theme. */
const CODES: Record<Tone, number> = {
  good: 32,
  warn: 33,
  bad: 31,
  info: 36,
  dim: 2,
  bold: 1,
  gray: 90,
};
const SGR = /\u001b\[\d+m/g;
const SYMBOLIC = /^(?:~\/|\$|https?:\/\/)/;
const ABSOLUTE = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/;

export const paint = (style: Style, tone: Tone, text: string): string =>
  style.colour ? `\u001b[${CODES[tone]}m${text}\u001b[0m` : text;

/** Bold title accent for headers (uses the terminal's own palette). */
export const accentBold = (style: Style, text: string): string =>
  style.colour ? `\u001b[1m\u001b[36m${text}\u001b[0m` : text;

/** Highlights a matched search term inside an excerpt (bold yellow, like ripgrep). */
export const highlightMatch = (style: Style, text: string, query: string): string => {
  if (!style.colour || query === '') return text;
  const lowerText = text.toLowerCase();
  const lowerQuery = query.toLowerCase();
  let out = '';
  let from = 0;
  while (from < text.length) {
    const at = lowerText.indexOf(lowerQuery, from);
    if (at < 0) {
      out += paint(style, 'gray', text.slice(from));
      break;
    }
    if (at > from) out += paint(style, 'gray', text.slice(from, at));
    out += `\u001b[1m\u001b[33m${text.slice(at, at + query.length)}\u001b[0m`;
    from = at + query.length;
  }
  return out;
};

export const visibleLength = (text: string): number => text.replace(SGR, '').length;

export const dot = (style: Style): string => (style.ascii ? '-' : '·');
export const metaSep = (style: Style): string => (style.ascii ? ' - ' : ' · ');

const escape = (char: string): string =>
  [...Array(char.length).keys()].map((i) => `\\u${char.charCodeAt(i).toString(16).padStart(4, '0')}`).join('');

/** File names come from the repo, so they must not be able to control the terminal. */
export const safe = (style: Style, text: string): string =>
  text.replace(style.ascii ? /[^\x20-\x7e]/gu : /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, escape);

export const count = (n: number): string => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
export const plural = (n: number, word: string): string => `${count(n)} ${word}${n === 1 ? '' : 's'}`;
export const bytes = (n: number): string => `${count(n)} B`;
export const tokens = (n: number): string => `~${count(n)}`;

/** Where a reader finds out why a fact is only assumed. The file is committed, unlike the notes it replaces. */
export const assumptionLink = (id: string): string => `https://github.com/nikitao13/honor/blob/main/ASSUMPTIONS.md#${id.toLowerCase()}`;

/** Turns a repo-relative or absolute path into one relative to `cwd`, while keeping `~/` and `$ENV/` compact. */
export function displayPath(path: string, ctx?: ViewContext): string {
  if (!ctx?.cwd || SYMBOLIC.test(path)) return path;
  const cwd = ctx.cwd.replaceAll('\\', '/');
  const slashPath = path.replaceAll('\\', '/');
  if (ABSOLUTE.test(slashPath)) return relative(cwd, slashPath) || '.';
  if (!ctx.root) return slashPath;
  const root = ctx.root.replaceAll('\\', '/');
  if (root === cwd) return slashPath;
  return relative(cwd, join(root, slashPath)) || '.';
}

/** Splits a slash-separated path into directory (without trailing slash) and filename. */
export function splitDir(path: string): { dir: string; base: string } {
  const slash = path.lastIndexOf('/');
  return slash < 0 ? { dir: '', base: path } : { dir: path.slice(0, slash), base: path.slice(slash + 1) };
}

/**
 * Middle-truncates the directory part of a path (`packages/…/config.json`) so the filename stays visible
 * and the result fits within `maxWidth`.
 */
export function middleTruncate(path: string, maxWidth: number, ascii = false): string {
  if (!Number.isFinite(maxWidth) || path.length <= maxWidth) return path;
  const ellipsis = ascii ? '...' : '…';
  if (maxWidth <= ellipsis.length) return ellipsis.slice(0, Math.max(0, maxWidth));

  const slash = path.lastIndexOf('/');
  if (slash < 0) {
    const keep = maxWidth - ellipsis.length;
    const left = Math.ceil(keep / 2);
    const right = keep - left;
    return `${path.slice(0, left)}${ellipsis}${right > 0 ? path.slice(path.length - right) : ''}`;
  }

  const file = path.slice(slash + 1);
  const dir = path.slice(0, slash);
  const segments = dir.split('/');
  const leading = segments[0] === '' && segments.length > 1 ? `/${segments[1]}` : segments[0]!;
  const startIdx = segments[0] === '' && segments.length > 1 ? 2 : 1;

  // Try keeping leading dir segment + ellipsis + as many trailing dir segments as fit + filename.
  const minimal = `${leading}/${ellipsis}/${file}`;
  if (minimal.length <= maxWidth) {
    const tail: string[] = [];
    for (let i = segments.length - 1; i >= startIdx + 1; i--) {
      const next = [segments[i]!, ...tail];
      const candidate = `${leading}/${ellipsis}/${next.join('/')}/${file}`;
      if (candidate.length <= maxWidth) tail.unshift(segments[i]!);
      else break;
    }
    return tail.length > 0 ? `${leading}/${ellipsis}/${tail.join('/')}/${file}` : minimal;
  }

  // Try ellipsis + filename.
  const short = `${ellipsis}/${file}`;
  if (short.length <= maxWidth) return short;

  // Filename alone exceeds maxWidth: middle-truncate filename.
  const keep = maxWidth - ellipsis.length;
  const left = Math.ceil(keep / 2);
  const right = keep - left;
  return `${file.slice(0, left)}${ellipsis}${right > 0 ? file.slice(file.length - right) : ''}`;
}

/** Middle-truncates a directory header (`packages/…/sub/`) so it fits within `maxWidth`. */
export function truncateDir(dir: string, maxWidth: number, ascii = false): string {
  const withSlash = dir.endsWith('/') ? dir : `${dir}/`;
  if (!Number.isFinite(maxWidth) || withSlash.length <= maxWidth) return withSlash;
  const trimmed = dir.replace(/\/+$/, '');
  const truncated = middleTruncate(trimmed, Math.max(1, maxWidth - 1), ascii);
  return `${truncated}/`;
}

/**
 * Formats a path with a dimmed directory prefix and bold filename (`dim(src/config/) + bold(settings.json)`),
 * middle-truncating the directory when `maxWidth` is exceeded.
 */
export function formatPath(
  path: string,
  style: Style,
  options: { maxWidth?: number | undefined; line?: number | null | undefined } = {},
): string {
  const clean = safe(style, path);
  const lineSuffix = options.line != null ? `:${options.line}` : '';
  const max = options.maxWidth;
  const shown = max !== undefined && Number.isFinite(max)
    ? middleTruncate(clean, Math.max(4, max - lineSuffix.length), style.ascii)
    : clean;
  const slash = shown.lastIndexOf('/');
  const body = slash < 0
    ? paint(style, 'bold', shown)
    : `${paint(style, 'gray', shown.slice(0, slash + 1))}${paint(style, 'bold', shown.slice(slash + 1))}`;
  return lineSuffix ? `${body}${paint(style, 'info', lineSuffix)}` : body;
}

/** Formats a directory header in dim gray text, middle-truncated if needed. */
export function formatDir(dir: string, style: Style, maxWidth?: number): string {
  const clean = safe(style, dir);
  const shown = maxWidth !== undefined && Number.isFinite(maxWidth)
    ? truncateDir(clean, maxWidth, style.ascii)
    : (clean.endsWith('/') ? clean : `${clean}/`);
  return paint(style, 'gray', shown);
}

export interface DirGroup<T> {
  /** Shared directory (without trailing slash) when 2+ items live in it, otherwise null (render inline). */
  dir: string | null;
  items: T[];
}

/**
 * Groups items that share the same non-empty directory (when 2+ items live in that directory),
 * preserving first-seen order. Singletons stay inline (`dir: null`) to avoid extra header lines.
 */
export function groupByDir<T>(items: T[], getPath: (item: T) => string): DirGroup<T>[] {
  const byDir = new Map<string, T[]>();
  for (const item of items) {
    const { dir } = splitDir(getPath(item));
    if (dir === '') continue;
    const list = byDir.get(dir);
    if (list) list.push(item);
    else byDir.set(dir, [item]);
  }
  const emitted = new Set<string>();
  const out: DirGroup<T>[] = [];
  for (const item of items) {
    const { dir } = splitDir(getPath(item));
    const shared = dir !== '' ? byDir.get(dir) : undefined;
    if (shared && shared.length >= 2) {
      if (emitted.has(dir)) continue;
      emitted.add(dir);
      out.push({ dir, items: shared });
    } else {
      out.push({ dir: null, items: [item] });
    }
  }
  return out;
}

/** Computes available character width for a path on a line with fixed prefix and trailing metadata. */
export function pathBudget(columns: number | undefined, prefixLen: number, suffixLen: number): number | undefined {
  if (columns === undefined || !Number.isFinite(columns)) return undefined;
  return Math.max(12, columns - prefixLen - suffixLen);
}

/** Box-drawing symbols matching `@clack/prompts` so interactive and direct CLI output share one visual system. */
export function chrome(style: Style) {
  return style.ascii
    ? { top: '+', bar: '|', end: '+', step: '*', sub: 'o', corner: '`-', arrow: '->', rule: '-' }
    : { top: '┌', bar: '│', end: '└', step: '◆', sub: '◇', corner: '└', arrow: '→', rule: '─' };
}

/** Opening rail line: `┌  repo  scope: all`, matching `@clack/prompts` gray rails. */
export function frameTop(style: Style, title: string, meta?: string): string {
  const c = chrome(style);
  const head = `${paint(style, 'gray', c.top)}  ${accentBold(style, safe(style, title))}`;
  return meta ? `${head}  ${paint(style, 'gray', safe(style, meta))}` : head;
}

/** Rail-prefixed body line: `│  ...`, or a bare `│` spacer when empty. */
export function rail(style: Style, content = ''): string {
  const bar = paint(style, 'gray', chrome(style).bar);
  return content === '' ? bar : `${bar}  ${content}`;
}

/** Major section header on the rail: `◆  Title  meta`. */
export function section(style: Style, title: string, meta?: string, glyphTone: Tone = 'info', titleTone: Tone = 'bold'): string {
  const c = chrome(style);
  const head = `${paint(style, glyphTone, c.step)}  ${paint(style, titleTone, title)}`;
  return meta ? `${head}  ${paint(style, 'gray', meta)}` : head;
}

/** Secondary section header on the rail: `◇  Title  meta`. */
export function subSection(style: Style, title: string, meta?: string, glyphTone: Tone = 'gray'): string {
  const c = chrome(style);
  const head = `${paint(style, glyphTone, c.sub)}  ${paint(style, 'gray', title)}`;
  return meta ? `${head}  ${paint(style, 'gray', meta)}` : head;
}

/** Closing rail line: `└  summary or hint`. */
export function frameEnd(style: Style, text: string, tone: Tone = 'gray'): string {
  const c = chrome(style);
  return `${paint(style, 'gray', c.end)}  ${paint(style, tone, text)}`;
}
