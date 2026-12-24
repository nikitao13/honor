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
  for (const match of text.matchAll(/\r(?=\n)/g)) {
    if (!out.some(([from, to]) => from <= match.index && match.index < to)) out.push([match.index, match.index + 1]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

export interface ImportRef {
  path: string;
  /** Character offset in the text, or of the nearest block when the lexer rewrote the source. */
  offset: number;
}

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Where a token's text stands in the source. The lexer changes white space, so the text of a token can differ from the
 * source, and an exact search would skip to a later copy of it.
 */
function locate(raw: string, source: string, from: number): { index: number; length: number } {
  const exact = source.indexOf(raw, from);
  if (/^[ \t\n]*$/.test(raw)) return { index: exact, length: raw.length };
  // The lexer also turns a tab into spaces and drops indentation, so any run of white space may stand for another.
  // White space at the ends belongs to the neighbouring tokens, so it must not stretch: a tab may stand for spaces at the
  // start only, and the end stays as written.
  const [, lead = '', body = '', tail = ''] = /^([ \t\n]*)([^]*?)([ \t\n]*)$/.exec(raw) ?? [];
  const start = lead === '' ? '' : `${lead.includes('\n') ? '(?:[ \\t]*\\n)+' : ''}[ \\t]*`;
  const loose = new RegExp(`${start}${escape(body).replace(/[ \t\n]+/g, '[ \\t\\n]*')}${escape(tail)}`, 'g');
  loose.lastIndex = from;
  const match = loose.exec(source);
  return match ? { index: match.index, length: match[0].length } : { index: exact, length: raw.length };
}

/** `@path` at the start of a run of text or after a space. Code and comments are skipped. */
export function findImports(text: string): ImportRef[] {
  if (!text.includes('@')) return [];
  const original = originalOffsets(text);
  // The lexer reads a lone CR as a line break too. Both keep the length, except CRLF, which `original` maps back.
  const source = text.replaceAll('\r\n', '\n').replaceAll('\r', '\n');
  const out: ImportRef[] = [];
  /** Where the last reference was found, so the next one is looked for after it. */
  let behind = 0;
  /**
   * `aligned`: the run is the source at `start`, letter for letter, so positions can be read off. Otherwise the lexer has
   * rewritten it, and `start` only says where to begin looking.
   */
  const scan = (run: string, start: number, aligned: boolean): void => {
    for (const match of run.matchAll(/(?:^|(\s))@((?:[^\s\\]|\\ )+)/g)) {
      const path = match[2]!.replace(/#.*$/s, '').replaceAll('\\ ', ' ').replace(/[.,;:!?)]+$/, '');
      let found = -1;
      if (aligned) {
        found = start + match.index + (match[1]?.length ?? 0);
      } else {
        // The lexer drops indentation, so look the reference up again in the source.
        // A reference after a space must follow a space there too, so `me@a.md` before it is not taken for it. The end of a
        // comment counts, because the run has its comments blanked out.
        const wanted = escape(`@${match[2]!}`);
        const hunt = new RegExp(match[1] === undefined ? wanted : `(?<=(?:\\s|-->)[ \\t]*)${wanted}`, 'g');
        hunt.lastIndex = Math.max(start, behind);
        const hit = hunt.exec(source);
        if (hit) found = hit.index;
      }
      if (found >= 0) behind = found + 1;
      const explicit = path.startsWith('./') || path.startsWith('~/') || (path.startsWith('/') && path !== '/');
      if (explicit || /^[a-zA-Z0-9._-]/.test(path)) out.push({ path, offset: original(found >= 0 ? found : behind) });
    }
  };
  /** `verbatim`: `parentRaw` stands in the source at `start` exactly as it is. If not, `start` is only a lower bound. */
  const visit = (tokens: Token[], parentRaw: string, start: number, verbatim: boolean): void => {
    let position = 0;
    for (const token of tokens) {
      const { index: found, length } = locate(token.raw, parentRaw, position);
      const exact = verbatim && found >= 0 && parentRaw.startsWith(token.raw, found);
      const at = verbatim ? start + (found < 0 ? position : found) : start;
      if (found >= 0) position = found + length;
      if (token.type === 'code' || token.type === 'codespan') continue;
      if (token.type === 'html') {
        const rest = isComment(token) ? token.raw.replace(COMMENT, (c) => ' '.repeat(c.length)) : '';
        scan(rest, at, exact);
        continue;
      }
      const { items, tokens: inner } = token as { items?: Token[]; tokens?: Token[] };
      const children = items ?? inner;
      if (children && children.length > 0) visit(children, token.raw, at, exact);
      else if (token.type === 'text') scan((token as { text: string }).text, at, false);
    }
  };
  visit(lex(text), source, 0, true);
  return out;
}
