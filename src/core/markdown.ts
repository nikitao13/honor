import { Lexer, type Token } from 'marked';
import type { Range } from './text.ts';

const COMMENT = /<!--[\s\S]*?-->/g;
const isComment = (token: Token): boolean => token.type === 'html' && token.raw.trimStart().startsWith('<!--') && token.raw.includes('-->');

/** The lexer turns CRLF into LF. This maps its offsets back to the original text. */
function originalOffsets(text: string): (offset: number) => number {
  if (!text.includes('\r')) return (offset) => offset;
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    map.push(i);
    if (text[i] === '\r' && text[i + 1] === '\n') i++;
  }
  map.push(text.length);
  return (offset) => map[offset] ?? text.length;
}

const lex = (text: string): Token[] => new Lexer({ gfm: false }).lex(text);

/** Character ranges that go when HTML comments standing on their own are removed, in order. */
export function blockComments(text: string): Range[] {
  if (!text.includes('<!--')) return [];
  const original = originalOffsets(text);
  const source = text.replaceAll('\r\n', '\n');
  const out: Range[] = [];
  const remove = (from: number, to: number): void => { out.push([original(from), original(to)]); };
  let at = 0;
  for (const token of lex(text)) {
    if (isComment(token)) {
      if (token.raw.replace(COMMENT, '').trim() === '') {
        // Nothing but space left: the whole block goes, with the line breaks after it.
        let end = at + token.raw.length;
        while (source[end] === '\n') end++;
        remove(at, end);
      } else {
        for (const m of token.raw.matchAll(COMMENT)) remove(at + m.index, at + m.index + m[0].length);
      }
    }
    at += token.raw.length;
  }
  // The text is put back together from the lexer's copy, which has no CR.
  const breaks: Range[] = [];
  let block = 0;
  for (const { index } of text.matchAll(/\r(?=\n)/g)) {
    while (block < out.length && out[block]![1] <= index) block++;
    if (block === out.length || index < out[block]![0]) breaks.push([index, index + 1]);
  }
  return [...out, ...breaks].sort((a, b) => a[0] - b[0]);
}

export interface ImportRef {
  path: string;
  /** Character offset in the text, or of the nearest block when the lexer rewrote the source. */
  offset: number;
}

/**
 * Characters that the lexer reads the way it reads `@` (as punctuation, not as part of a word, a delimiter or a block
 * marker) and that an email link accepts before its `@`. A tag of them goes right before each `@`.
 */
const DIGITS = ['#', '$', '%', "'", '+', '/', '=', '?', '^', '{', '|', '}', '-', '.'];

const REFERENCE = /(?:^|(\s))@((?:[^\s\\]|\\ )+)/g;
const tidy = (written: string): string => {
  const path = written.replace(/#.*$/s, '').replaceAll('\\ ', ' ');
  // Not a regular expression: one that is anchored at the end tries again from each character of a long run.
  let end = path.length;
  while (end > 0 && '.,;:!?)'.includes(path[end - 1]!)) end--;
  return path.slice(0, end);
};
const importable = (path: string): boolean => {
  const explicit = path.startsWith('./') || path.startsWith('~/') || (path.startsWith('/') && path !== '/');
  return explicit || /^[a-zA-Z0-9._-]/.test(path);
};

/** The references in text that the lexer returned, in the order written, as the lexer sees them. */
function walk(tokens: Token[], scan: (run: string) => void): void {
  for (const token of tokens) {
    if (token.type === 'code' || token.type === 'codespan') continue;
    if (token.type === 'html') {
      // What a comment holds is hidden; what stands beside it is text.
      if (isComment(token)) scan(token.raw.replace(COMMENT, (c) => ' '.repeat(c.length)));
      continue;
    }
    const { items, tokens: inner } = token as { items?: Token[]; tokens?: Token[] };
    const children = items ?? inner;
    if (children && children.length > 0) walk(children, scan);
    else if (token.type === 'text') scan((token as { text: string }).text);
  }
}

/**
 * `@path` at the start of a run of text or after a space. Code and comments are skipped.
 *
 * The lexer changes white space, drops indentation and decodes entities, so the text it hands back cannot be searched
 * for in the source, and a search can land on a later copy. So the text is read twice. The first reading gives the
 * references, exactly as the lexer sees them. In the second, a tag naming each `@` is put right before it; the tag
 * travels through the lexer in the text, so a reference says which `@` it began at. The second reading is used only when
 * it finds the same references as the first, which it does unless the tag itself changed what the lexer made of the text.
 */
export function findImports(text: string): ImportRef[] {
  if (!text.includes('@')) return [];
  const refs: string[] = [];
  walk(lex(text), (run) => {
    for (const match of run.matchAll(REFERENCE)) {
      const path = tidy(match[2]!);
      if (importable(path)) refs.push(path);
    }
  });
  if (refs.length === 0) return [];

  const at: number[] = [];
  for (let i = text.indexOf('@'); i >= 0; i = text.indexOf('@', i + 1)) {
    // An `@` after an odd number of backslashes is escaped, so it starts no reference. A tag in front would be escaped instead.
    let slashes = 0;
    while (text[i - 1 - slashes] === '\\') slashes++;
    // After a `<` that is not escaped it is never a reference either, and a tag there would turn `<@x>` into an email link.
    let before = 0;
    while (text[i - 2 - before] === '\\') before++;
    if (slashes % 2 === 0 && !(text[i - 1] === '<' && before % 2 === 0)) at.push(i);
  }
  let width = 1;
  for (let reach = DIGITS.length; reach < at.length; reach *= DIGITS.length) width++;
  const tag = (n: number): string => {
    let out = '';
    for (let rest = n, i = 0; i < width; i++, rest = Math.floor(rest / DIGITS.length)) out = DIGITS[rest % DIGITS.length]! + out;
    return out;
  };
  let marked = '';
  let from = 0;
  at.forEach((index, n) => {
    marked += text.slice(from, index) + tag(n);
    from = index;
  });
  marked += text.slice(from);

  const value = new Map(DIGITS.map((d, i) => [d, i]));
  const found: ImportRef[] = [];
  const digits = `[${DIGITS.map((d) => `\\${d}`).join('')}]{${width}}`;
  const tagged = new RegExp(`(?:^|(\\s))(${digits})@((?:[^\\s\\\\]|\\\\ )+)`, 'g');
  walk(lex(marked), (run) => {
    for (const match of run.matchAll(tagged)) {
      // A later `@` in the path carries its own tag (unless it follows a `<`), which is not part of the name.
      const pieces = match[3]!.split('@');
      const path = tidy(pieces.map((piece, i) => (i < pieces.length - 1 && value.has(piece.at(-1)!) ? piece.slice(0, Math.max(0, piece.length - width)) : piece)).join('@'));
      if (!importable(path)) continue;
      let number = 0;
      for (const char of match[2]!) number = number * DIGITS.length + value.get(char)!;
      found.push({ path, offset: at[number] ?? -1 });
    }
  });
  if (found.length === refs.length && found.every((f, i) => f.path === refs[i] && f.offset >= 0)) return found;
  return approximate(text, refs);
}

/**
 * For the rare text where tagging changed the reading, such as an `@` written as an entity: each reference is put at
 * the next `@` that is followed by what it names, after the one before it.
 */
function approximate(text: string, refs: string[]): ImportRef[] {
  let behind = 0;
  return refs.map((path) => {
    const hit = text.indexOf(`@${path.slice(0, 1)}`, behind);
    const offset = hit >= 0 ? hit : text.indexOf('@', behind);
    if (offset >= 0) behind = offset + 1;
    return { path, offset: offset >= 0 ? offset : Math.max(0, text.lastIndexOf('@')) };
  });
}
