import * as fc from 'fast-check';
import { expect, test } from 'vitest';
import { findImports } from '../src/core/markdown.ts';
import { clean, loadedSegments } from '../src/core/text.ts';

const piece = fc.constantFrom(
  '\ufeff', '---\n', 'paths: x\n', '<!-- c -->', '<!--', '-->', '\n', '\r\n', '\n\n', '```\n', '- ', '> ', '# ', '    ', 'é😀', 'text ', '@a.md', '@é.md ', '**', '`', '<div>\n',
);
const document = fc.array(piece, { maxLength: 30 }).map((parts) => parts.join(''));

test('the bytes kept are the text the model sees', async () => {
  await fc.assert(fc.property(document, fc.constantFrom('always' as const, 'at-start' as const), (text, trim) => {
    const bytes = new TextEncoder().encode(text);
    const cleaned = clean(bytes, { bom: true, frontmatter: true, htmlComments: true, trim });
    const kept = loadedSegments(bytes, cleaned.removedBytes).filter((s) => s.fate === 'loaded').map((s) => bytes.subarray(s.start, s.end));
    expect(new TextDecoder('utf-8', { ignoreBOM: true }).decode(Buffer.concat(kept))).toBe(cleaned.text);
  }), { numRuns: 2000 });
});

// Also separators the lexer treats in its own way: tabs, lone CRs, and a word right before an @.
const wild = fc.array(fc.oneof(piece, fc.constantFrom('\t', '\r', 'me', ' ', '\n\t@a.md', '\r@b.md', ' @a.md', 'x@a.md ', '1. ', '|', '\\', '  \n', '\t\t', '\n\t', '    @a.md', '<b>', '</b>', '---', '===\n', '[l](u)', '&amp;')), { maxLength: 60 }).map((parts) => parts.join(''));

// More that the lexer reads in its own way: emphasis, links, escapes, email links, entities and later `@` signs.
const hard = fc.array(fc.oneof(wild, fc.constantFrom('@', '_', '*@a.md*', '_@b.md_', '@_x_', '<a@b.c>', '<@a.md>', '\\@a.md', '\\\\@a.md', '[@a.md](x)', '@a\\ b.md', '@a.md#h', '@./x', '@~/x', '@@a.md', '@_x_x@a.md', '\\<@a.md', '<<@a.md', '<@', '&#64;a.md', '&#x40;b.md', '&#X40;d', '`&#64;a.md`', '<!-- &#64;a.md -->', '&#64;&#64;a.md', '~~', '[x]: @a.md\n', '> @a.md\n', '1. @a.md\n', '\t- @a.md\n', '"@a.md"')), { maxLength: 40 }).map((parts) => parts.join(''));

test('an import is reported where it is written', async () => {
  await fc.assert(fc.property(fc.oneof(wild, hard), (text) => {
    const found = findImports(text);
    for (const { path, offset } of found) {
      // At the `@`, or at the entity that stands for it.
      expect(text[offset] === '@' || /^&#[xX0-9]/.test(text.slice(offset))).toBe(true);
      // The name that follows the `@` is the name that was reported, unless the text escapes part of it.
      if (!text.includes('\\') && !text.includes('&#')) expect(text.startsWith(`@${path.slice(0, 3)}`, offset)).toBe(true);
    }
    // They come in the order written, each from its own `@`.
    const at = found.map((f) => f.offset);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  }), { numRuns: 3000 });
});

test('an @ written as an entity keeps the places of the other references and is put at the entity', () => {
  const where = (text: string) => findImports(text).map((i) => [i.path, i.offset]);
  expect(where('&#64;a.md @b.md @c.md')).toEqual([['a.md', 0], ['b.md', 10], ['c.md', 16]]);
  // Not inside the code, the comment or the fence that come before it.
  expect(where('`@a.md` &#64;a.md')).toEqual([['a.md', 8]]);
  expect(where('<!-- @a.md -->\n\n&#64;a.md')).toEqual([['a.md', 16]]);
  expect(where('```\n@a.md\n```\n&#64;a.md')).toEqual([['a.md', 14]]);
  // Two references with one name are two places.
  expect(where('@a.md &#64;a.md')).toEqual([['a.md', 0], ['a.md', 6]]);
  expect(where('&#64;a\n@b')).toEqual([['a', 0], ['b', 7]]);
  expect(where('&#x40;a.md @b.md')).toEqual([['a.md', 0], ['b.md', 11]]);
  // An entity inside the name, and one that no reference starts at.
  expect(where('@a&#64;b.md `&#64;c.md`')).toEqual([['a@b.md', 0]]);
  expect(where('&commat;a.md @b.md')).toEqual([['b.md', 13]]);
});

test('a backslash right before a comment does not leave a space on the name', () => {
  expect(findImports('@a.md\\<!-- c -->').map((i) => i.path)).toEqual(['a.md']);
});

test('many references are found quickly, and entities among them do not slow it', () => {
  const text = Array.from({ length: 20_000 }, (_, i) => `see @doc${i}.md and more words\n`).join('').replace('@doc7.md', '&#64;doc7.md');
  const start = performance.now();
  const found = findImports(text);
  expect(found.length).toBe(20_000);
  expect(found[7]).toEqual({ path: 'doc7.md', offset: text.indexOf('&#64;doc7.md') });
  expect(performance.now() - start).toBeLessThan(3000);
});

test('the case that failed once on Windows: an import after a comment and a tab-indented line', () => {
  const text = '1. <!-- c -->\n\t\n\t@a.md  \n    @a.md';
  expect(findImports(text).map((i) => i.offset)).toEqual([text.indexOf('@a.md'), text.lastIndexOf('@a.md')]);
  expect(findImports('@_x_x@a.md [@a.md](x)').map((i) => i.offset)).toEqual([0, 12]);
  expect(findImports('1. \n\t@a.mdx@a.md [@a.md](x)').map((i) => i.offset)).toEqual([5, 18]);
  expect(findImports('a <a@b.c> @a.md\\@@b.md').map((i) => i.path)).toEqual(['a.md', 'b.md']);
  // An `@` right after `<` starts no reference, and tagging it must not turn `<@a.md>` into an email link.
  const bracket = '<a@b.c>\r@b.md<@';
  expect(findImports(bracket)).toEqual([{ path: 'b.md<@', offset: 8 }]);
});

test('an import after an email link is found at its own place, whichever @ of the text the link has', () => {
  for (let before = 0; before < 30; before++) {
    const text = `${'@a.md '.repeat(before)}<a@b.c>@b.md`;
    expect(findImports(text).at(-1), `${before} before`).toEqual({ path: 'b.md', offset: text.lastIndexOf('@') });
  }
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
