import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { findImports } from '../src/core/markdown.ts';
import { clean, loadedSegments } from '../src/core/text.ts';

const piece = fc.constantFrom(
  '\ufeff', '---\n', 'paths: x\n', '<!-- c -->', '<!--', '-->', '\n', '\r\n', '\n\n', '```\n', '- ', '> ', '# ', '    ', 'é😀', 'text ', '@a.md', '@é.md ', '**', '`', '<div>\n',
);
const document = fc.array(piece, { maxLength: 30 }).map((parts) => parts.join(''));

test('the bytes kept are the text the model sees', () => {
  fc.assert(fc.property(document, fc.constantFrom('always' as const, 'at-start' as const), (text, trim) => {
    const bytes = new TextEncoder().encode(text);
    const cleaned = clean(bytes, { bom: true, frontmatter: true, htmlComments: true, trim });
    const kept = loadedSegments(bytes, cleaned.removedBytes).filter((s) => s.fate === 'loaded').map((s) => bytes.subarray(s.start, s.end));
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(Buffer.concat(kept))).toBe(cleaned.text);
  }), { numRuns: 2000 });
});

// Also separators the lexer treats in its own way: tabs, lone CRs, and a word right before an @.
const wild = fc.array(fc.oneof(piece, fc.constantFrom('\t', '\r', 'me', ' ', '\n\t@a.md', '\r@b.md', ' @a.md', 'x@a.md ', '1. ', '|', '\\', '  \n', '\t\t', '\n\t', '    @a.md', '<b>', '</b>', '---', '===\n', '[l](u)', '&amp;')), { maxLength: 60 }).map((parts) => parts.join(''));

test('an import is reported where it is written', () => {
  fc.assert(fc.property(wild, (text) => {
    for (const { offset } of findImports(text)) expect(text[offset]).toBe('@');
  }), { numRuns: 2000 });
});

test('an import after indentation is found at its own place, not at a later copy', () => {
  const text = '\ufeff<div>\n    @a.md    \r\n@a.md';
  expect(findImports(text).map((i) => i.offset)).toEqual([text.indexOf('@a.md'), text.lastIndexOf('@a.md')]);
});

test('a reference inside a word is not the import after it', () => {
  expect(findImports('me@a.md @a.md').map((i) => i.offset)).toEqual([8]);
  expect(findImports('me@a.md\n    @a.md').map((i) => i.offset)).toEqual([12]);
});

test('tabs and lone CRs before an import', () => {
  const tab = 'x\n\t@a.md\n\t@a.md';
  expect(findImports(tab).map((i) => i.offset)).toEqual([3, 10]);
  const cr = 'x\r  @a.md\r@a.md';
  expect(findImports(cr).map((i) => i.offset)).toEqual([4, 10]);
});

test('imports after a comment, a tab-indented list and a hard break', () => {
  for (const text of [
    '1. \r\n\t<!-- c -->@a.md', '- \n\t@a.md>  \n @a.md', '> \ufeff\n\t@a.md    \r@b.md',
    '1. \n\t@a.md\n\t<!-- c --> @a.md\n1. ', '> \n\n@a.md\n\n', '[l](u)\n\t@a.md  \n@a.md', '\ufeff\n\ufeff@a.md</b>\n\t@a.md',
  ]) {
    const found = findImports(text);
    expect(found.length, text).toBeGreaterThan(0);
    for (const { offset } of found) expect(text[offset], text).toBe('@');
    for (let i = 1; i < found.length; i++) expect(found[i]!.offset, text).toBeGreaterThan(found[i - 1]!.offset);
  }
  expect(findImports('1. \n\t@a.md\n\t<!-- c --> @a.md\n1. ').map((i) => i.offset)).toEqual([5, 23]);
});

test('two equal imports in one line are two positions', () => {
  const text = 'see @a.md and @a.md';
  expect(findImports(text).map((i) => i.offset)).toEqual([4, 14]);
});

test('invalid UTF-8 keeps its byte positions', () => {
  const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, 0xff, 0xe2, 0x82, 0x41, 0x20]);
  expect(clean(bytes, { bom: true, trim: 'always' }).removedBytes).toEqual([[0, 3], [7, 8]]);
});
