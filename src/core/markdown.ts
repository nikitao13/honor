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

/**
 * Where a token's text stands in the source. The lexer removes indentation after line breaks, so the text of a token can
 * differ from the source, and an exact search would skip to a later copy of it.
 */
function locate(raw: string, source: string, from: number): { index: number; length: number } {
  const exact = source.indexOf(raw, from);
  if (!raw.includes('\n')) return { index: exact, length: raw.length };
  const loose = new RegExp(raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('\n', '\n[ \\t]*'), 'g');
  loose.lastIndex = from;
  const match = loose.exec(source);
  return match ? { index: match.index, length: match[0].length } : { index: exact, length: raw.length };
}

/** `@path` at the start of a run of text or after a space. Code and comments are skipped. */
export function findImports(text: string): ImportRef[] {
  if (!text.includes('@')) return [];
  const original = originalOffsets(text);
  const source = text.replaceAll('\r\n', '\n');
  const out: ImportRef[] = [];
  const scan = (run: string, start: number): void => {
    let from = start;
    for (const match of run.matchAll(/(?:^|\s)@((?:[^\s\\]|\\ )+)/g)) {
      const path = match[1]!.replace(/#.*$/s, '').replaceAll('\\ ', ' ').replace(/[.,;:!?)]+$/, '');
      // The lexer drops indentation, so look the reference up again in the source. Each one is found after the last.
      const found = source.indexOf(`@${match[1]!}`, from);
      if (found >= 0) from = found + 1;
      const explicit = path.startsWith('./') || path.startsWith('~/') || (path.startsWith('/') && path !== '/');
      if (explicit || /^[a-zA-Z0-9._-]/.test(path)) out.push({ path, offset: original(found >= 0 ? found : from) });
    }
  };
  const visit = (tokens: Token[], parentRaw: string, start: number): void => {
    let position = 0;
    for (const token of tokens) {
      const { index: found, length } = locate(token.raw, parentRaw, position);
      const at = start + (found < 0 ? position : found);
      if (found >= 0) position = found + length;
      if (token.type === 'code' || token.type === 'codespan') continue;
      if (token.type === 'html') {
        const rest = isComment(token) ? token.raw.replace(COMMENT, (c) => ' '.repeat(c.length)) : '';
        scan(rest, at);
        continue;
      }
      const { items, tokens: inner } = token as { items?: Token[]; tokens?: Token[] };
      const children = items ?? inner;
      if (children && children.length > 0) visit(children, token.raw, at);
      else if (token.type === 'text') scan((token as { text: string }).text, at);
    }
  };
  visit(lex(text), source, 0);
  return out;
}
