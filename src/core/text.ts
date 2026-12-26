import { frontmatterEnd } from './frontmatter.ts';
import { blockComments } from './markdown.ts';
import type { Cleaning, Segment } from './types.ts';

// Unicode White_Space. Differs from String.trim, which also removes U+FEFF and keeps U+0085.
const SPACE = '[\\t-\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]';
const LEADING = new RegExp(`^${SPACE}*`);
const SPACE_CHAR = new RegExp(SPACE);
const NEWLINE = 10;

/** Start inclusive, end exclusive. Characters or bytes, depending on the function. */
export type Range = [start: number, end: number];

export const decode = (bytes: Uint8Array): string => new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes);
const byteLength = (text: string): number => new TextEncoder().encode(text).length;

const blankText = (text: string): boolean => LEADING.exec(text)![0].length === text.length;
export const isBlank = (bytes: Uint8Array): boolean => blankText(decode(bytes));

/** Byte offset of every character boundary asked for, in ascending order. */
function toByteOffsets(bytes: Uint8Array, text: string, offsets: number[]): number[] {
  if (byteLength(text) === bytes.length) {
    let at = 0;
    let total = 0;
    return offsets.map((offset) => {
      total += byteLength(text.slice(at, offset));
      at = offset;
      return total;
    });
  }
  // Invalid UTF-8: replacement characters stand for one to three bytes, so decode one byte at a time.
  const decoder = new TextDecoder('utf-8', { ignoreBOM: true });
  const starts: number[] = [];
  let begin = 0;
  for (let i = 0; i < bytes.length; i++) {
    const { length } = decoder.decode(bytes.subarray(i, i + 1), { stream: true });
    for (let n = 0; n < length; n++) starts.push(begin);
    if (length > 0) begin = i + 1;
  }
  return offsets.map((offset) => (offset >= text.length ? bytes.length : (starts[offset] ?? bytes.length)));
}

export interface Cleaned {
  /** What reaches the model. */
  text: string;
  /** Characters removed from the decoded file, in order. */
  removed: Range[];
  /** The same in bytes. */
  removedBytes: Range[];
  blank: boolean;
  /** Nested too deeply to find the comments in it. */
  tooDeep?: true;
}

export function clean(bytes: Uint8Array, how: Cleaning): Cleaned {
  const full = decode(bytes);
  const removed: Range[] = [];
  let tooDeep = false as boolean;
  let start = how.bom && full.startsWith('\ufeff') ? 1 : 0;
  if (how.frontmatter) start += frontmatterEnd(full.slice(start), how.frontmatter === 'own-lines');
  if (start > 0) removed.push([0, start]);
  if (how.htmlComments) {
    for (const [from, to] of blockComments(full.slice(start), () => { tooDeep = true; })) removed.push([start + from, start + to]);
  }
  const body = without(full, removed);
  const blank = blankText(body);
  const ranges = how.trim === 'always' ? trimmed(full, removed) : removed;
  const offsets = toByteOffsets(bytes, full, ranges.flat());
  return {
    text: without(full, ranges),
    removed: ranges,
    removedBytes: ranges.map((_, i) => [offsets[i * 2]!, offsets[i * 2 + 1]!]),
    blank,
    ...(tooDeep && { tooDeep: true as const }),
  };
}

function without(text: string, removed: Range[]): string {
  let out = '';
  let at = 0;
  for (const [start, end] of removed) {
    out += text.slice(at, start);
    at = end;
  }
  return out + text.slice(at);
}

/** Extends the removed ranges over whitespace at both ends of what is left. */
function trimmed(text: string, removed: Range[]): Range[] {
  const gone = new Uint8Array(text.length);
  for (const [start, end] of removed) gone.fill(1, start, end);
  for (let i = 0; i < text.length && (gone[i] || SPACE_CHAR.test(text[i]!)); i++) gone[i] = 1;
  for (let i = text.length - 1; i >= 0 && (gone[i] || SPACE_CHAR.test(text[i]!)); i--) gone[i] = 1;
  const out: Range[] = [];
  for (let i = 0; i < text.length; i++) {
    if (!gone[i]) continue;
    const start = i;
    while (i < text.length && gone[i]) i++;
    out.push([start, i]);
  }
  return out;
}

function newlinesBefore(bytes: Uint8Array, end: number, start = 0): number {
  let count = 0;
  for (let i = start; i < end; i++) if (bytes[i] === NEWLINE) count++;
  return count;
}

/** How many of the ascending numbers are at most `value`. */
function countUpTo(sorted: number[], value: number): number {
  let [low, high] = [0, sorted.length];
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle]! <= value) low = middle + 1;
    else high = middle;
  }
  return low;
}

/**
 * Finds the 1-based line of any character, reading the text only once. With `removed`, offsets count in what is left of
 * the text without those ranges, and lines in the whole of it.
 */
export function lineFinder(text: string, removed: Range[] = []): (offset: number) => number {
  const newlines: number[] = [];
  for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) newlines.push(i);
  const starts: number[] = [];
  const gone = [0];
  for (const [start, end] of removed) {
    starts.push(start - gone.at(-1)!);
    gone.push(gone.at(-1)! + end - start);
  }
  return (offset) => countUpTo(newlines, offset + gone[countUpTo(starts, offset)]! - 1) + 1;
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
  // Counted on from the segment before, since a file with CRLF has a segment for every line.
  let startLine = 1;
  for (const [end, fate] of ranges) {
    if (end <= start) continue;
    const endLine = startLine + newlinesBefore(bytes, end - 1, start);
    out.push({ start, end, startLine, endLine, fate });
    startLine = endLine + newlinesBefore(bytes, end, end - 1);
    start = end;
  }
  return out;
}

/** Loaded text with the removed parts marked, up to `cut`. Everything after it is lost. */
export function loadedSegments(bytes: Uint8Array, removed: Range[], cut = bytes.length): Segment[] {
  const parts: [number, Segment['fate']][] = [];
  for (const [start, end] of removed) {
    if (start >= cut) break;
    parts.push([start, 'loaded'], [Math.min(end, cut), 'stripped']);
  }
  return segmentsOf(bytes, [...parts, [cut, 'loaded'], [bytes.length, 'cut']]);
}

export const splitsCharacter = (bytes: Uint8Array, cut: number): boolean => ((bytes[cut] ?? 0) & 0xc0) === 0x80;
