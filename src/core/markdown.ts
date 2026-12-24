import { Lexer, type Token } from 'marked';
import type { Range } from './text.ts';

/** Not a regular expression: one looks for the end again from each comment that has none. */
function commentsIn(raw: string): Range[] {
  const out: Range[] = [];
  for (let from = raw.indexOf('<!--'); from >= 0;) {
    const end = raw.indexOf('-->', from + 4);
    if (end < 0) break;
    out.push([from, end + 3]);
    from = raw.indexOf('<!--', end + 3);
  }
  return out;
}

/** The text with something else in place of each comment. */
function replaceComments(raw: string, other: (length: number) => string): string {
  let out = '';
  let at = 0;
  for (const [from, to] of commentsIn(raw)) {
    out += raw.slice(at, from) + other(to - from);
    at = to;
  }
  return out + raw.slice(at);
}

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

/** The lexer calls itself for each level of nesting, so a file can nest too deeply for it. Then all of it counts as plain text. */
function lex(text: string, tooDeep?: () => void): Token[] {
  try {
    return new Lexer({ gfm: false }).lex(text);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    tooDeep?.();
    return [{ type: 'text', raw: text, text } as Token];
  }
}

/** Character ranges that go when HTML comments standing on their own are removed, in order. */
export function blockComments(text: string, tooDeep?: () => void): Range[] {
  if (!text.includes('<!--')) return [];
  const original = originalOffsets(text);
  const source = text.replaceAll('\r\n', '\n');
  const out: Range[] = [];
  const remove = (from: number, to: number): void => { out.push([original(from), original(to)]); };
  let at = 0;
  for (const token of lex(text, tooDeep)) {
    if (isComment(token)) {
      if (replaceComments(token.raw, () => '').trim() === '') {
        // Nothing but space left: the whole block goes, with the line breaks after it.
        let end = at + token.raw.length;
        while (source[end] === '\n') end++;
        remove(at, end);
      } else {
        for (const [from, to] of commentsIn(token.raw)) remove(at + from, at + to);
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
 * marker) and that an email link accepts before its `@`, which leaves out `^`. A tag of them goes right before each `@`.
 */
const DIGITS = ['#', '$', '%', "'", '+', '/', '=', '?', '{', '|', '}', '-', '.'];

const REFERENCE = /(?:^|(\s))@((?:[^\s\\]|\\ )+)/g;
/** Not a regular expression: one that is anchored at the end tries again from each character of a long run. */
const withoutPunctuation = (path: string): string => {
  let end = path.length;
  while (end > 0 && '.,;:!?)'.includes(path[end - 1]!)) end--;
  return path.slice(0, end);
};
const unescaped = (written: string): string => written.replace(/#.*$/s, '').replaceAll('\\ ', ' ');
const tidy = (written: string): string => withoutPunctuation(unescaped(written)).trimEnd();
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
      if (isComment(token)) scan(replaceComments(token.raw, (length) => ' '.repeat(length)));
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
export function findImports(text: string, tooDeep?: () => void): ImportRef[] {
  if (!text.includes('@')) return [];
  const refs: string[] = [];
  walk(lex(text, tooDeep), (run) => {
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
  const digits = `[${DIGITS.map((d) => `\\${d}`).join('')}]{${width}}`;
  const tagged = new RegExp(`(?:^|(\\s))(${digits})@((?:[^\\s\\\\]|\\\\ )+)`, 'g');
  /** Where each tagged reference began; what it names comes from the plain reading. */
  const tagged_at: number[] = [];
  walk(lex(marked), (run) => {
    const reading = new RegExp(tagged);
    for (let match = reading.exec(run); match; match = reading.exec(run)) {
      let number = 0;
      for (const char of match[2]!) number = number * DIGITS.length + value.get(char)!;
      if (number >= at.length) {
        // Characters of the document that look like a tag, in front of an `@` that was written as an entity. Look on from here.
        reading.lastIndex = match.index + 1;
        continue;
      }
      tagged_at.push(at[number]!);
    }
  });
  const spots = tagged_at.map((offset) => ({ offset, names: nameAfter(text, offset + 1) }));
  // Both readings must find the same references: each place has to be followed by the name the plain reading found.
  if (spots.length === refs.length && spots.every((spot, i) => spot.offset >= 0 && named(spot.names, refs[i]!))) {
    return refs.map((path, i) => ({ path, offset: spots[i]!.offset }));
  }
  return align(text, refs, spots);
}

/** `&#64;` and `&#x40;`, which the lexer decodes to `@` and which therefore carry no tag. */
const ENTITY = /&#(?:0*64|[xX]0*40);/g;

/** Characters of a name that are read, so that a long word with many `@` in it is not read again from each of them. */
const MAX_WRITTEN = 1000;
/** Characters of a name that are compared: fewer, since an entity takes more characters than it stands for. */
const MAX_COMPARED = 100;

/**
 * The name written after a reference, as far as the text goes, with an entity read as `@` and left alone (the lexer
 * decodes it in text but not in an HTML block). The lexer may end the name sooner.
 */
const nameAfter = (text: string, from: number): string[] => {
  const name = new RegExp(`(?:[^\\s\\\\]|\\\\ ){1,${MAX_WRITTEN}}`, 'y');
  name.lastIndex = from;
  const written = name.exec(text)?.[0];
  if (written === undefined) return [];
  // Punctuation goes only from the end of a name, which this is not when the name is longer.
  const read = written.length < MAX_WRITTEN ? tidy : unescaped;
  return [read(written.replace(ENTITY, '@')), read(written)];
};

/** Whether a reference with this name could be the one written there. Where a comment sat in the name, the end may differ. */
const named = (names: string[], path: string): boolean => {
  const start = withoutPunctuation(path).slice(0, MAX_COMPARED);
  return names.some((n) => n.startsWith(start));
};

/**
 * For the rare text where the tagged reading found other references than the plain one, such as an `@` written as an
 * entity. The references the tagged reading found keep their places, and the others go to an entity that is followed by
 * their name. They are matched in order, and a reference with no place takes the one before it. Nothing is searched for
 * in the text beyond that, so code and comments cannot be picked by mistake.
 */
function align(text: string, refs: string[], found: { offset: number; names: string[] }[]): ImportRef[] {
  const spots = found.filter((f) => f.offset >= 0);
  for (const entity of text.matchAll(ENTITY)) spots.push({ offset: entity.index, names: nameAfter(text, entity.index + entity[0].length) });
  spots.sort((a, b) => a.offset - b.offset);
  let next = 0;
  let behind = 0;
  return refs.map((path) => {
    let at = next;
    while (at < spots.length && !named(spots[at]!.names, path)) at++;
    if (at === spots.length) return { path, offset: behind };
    next = at + 1;
    behind = spots[at]!.offset;
    return { path, offset: behind };
  });
}
