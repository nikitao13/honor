import type { Segment } from './types.ts';

// Unicode White_Space. Differs from String.trim, which also removes U+FEFF and keeps U+0085.
const SPACE = '[\\t-\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const LEADING = new RegExp(`^${SPACE}*`);
const SPACE_CHAR = new RegExp(SPACE);
const NEWLINE = 10;

const decode = (bytes: Uint8Array): string => new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
const byteLength = (text: string): number => new TextEncoder().encode(text).length;

export const isBlank = (bytes: Uint8Array): boolean => {
  const text = decode(bytes);
  return LEADING.exec(text)![0].length === text.length;
};

/** Byte range left after removing surrounding whitespace. */
export function trimmedRange(bytes: Uint8Array): [start: number, end: number] {
  const text = decode(bytes);
  const start = byteLength(LEADING.exec(text)![0]);
  let last = text.length;
  while (last > 0 && SPACE_CHAR.test(text[last - 1]!)) last--;
  const end = bytes.length - byteLength(text.slice(last));
  return end < start ? [bytes.length, bytes.length] : [start, end];
}

function newlinesBefore(bytes: Uint8Array, end: number): number {
  let count = 0;
  for (let i = 0; i < end; i++) if (bytes[i] === NEWLINE) count++;
  return count;
}

/** 1-based line holding the byte at `offset`. */
export const lineAt = (bytes: Uint8Array, offset: number): number => newlinesBefore(bytes, offset) + 1;

export function lineCount(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  return newlinesBefore(bytes, bytes.length) + (bytes[bytes.length - 1] === NEWLINE ? 0 : 1);
}

/** Leaves out empty ranges, so callers can pass boundaries without checking them. */
export function segmentsOf(bytes: Uint8Array, ranges: [end: number, fate: Segment['fate']][]): Segment[] {
  const out: Segment[] = [];
  let start = 0;
  for (const [end, fate] of ranges) {
    if (end <= start) continue;
    out.push({ start, end, startLine: lineAt(bytes, start), endLine: lineAt(bytes, end - 1), fate });
    start = end;
  }
  return out;
}

export const splitsCharacter = (bytes: Uint8Array, cut: number): boolean => ((bytes[cut] ?? 0) & 0xc0) === 0x80;
