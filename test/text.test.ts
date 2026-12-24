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

test('an import is reported where it is written', () => {
  fc.assert(fc.property(document, (text) => {
    for (const { offset } of findImports(text)) expect(text[offset]).toBe('@');
  }), { numRuns: 2000 });
});

test('an import after indentation is found at its own place, not at a later copy', () => {
  const text = '\ufeff<div>\n    @a.md    \r\n@a.md';
  expect(findImports(text).map((i) => i.offset)).toEqual([text.indexOf('@a.md'), text.lastIndexOf('@a.md')]);
});

test('two equal imports in one line are two positions', () => {
  const text = 'see @a.md and @a.md';
  expect(findImports(text).map((i) => i.offset)).toEqual([4, 14]);
});

test('invalid UTF-8 keeps its byte positions', () => {
  const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, 0xff, 0xe2, 0x82, 0x41, 0x20]);
  expect(clean(bytes, { bom: true, trim: 'always' }).removedBytes).toEqual([[0, 3], [7, 8]]);
});
