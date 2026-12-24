import { rmSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { nodeFs } from '../src/cli/node-fs.ts';
import { onDisk } from './disk.ts';

const { base, repo } = onDisk({ files: { 'AGENTS.md': '\ufeffé\r\n', 'a/b.txt': '' }, git: 'none', expect: [] });
afterAll(() => rmSync(base, { recursive: true, force: true }));
const at = repo.replaceAll('\\', '/');

test('stat', () => {
  expect(nodeFs.stat(`${at}/AGENTS.md`)).toBe('file');
  expect(nodeFs.stat(`${at}/a`)).toBe('dir');
  expect(nodeFs.stat(`${at}/none`)).toBeNull();
  expect(nodeFs.stat(`${at}/AGENTS.md/x`)).toBeNull();
});

test('reads raw bytes', () => {
  expect([...nodeFs.readFile(`${at}/AGENTS.md`)]).toEqual([0xef, 0xbb, 0xbf, 0xc3, 0xa9, 13, 10]);
});

test('lists entries without following links', () => {
  symlinkSync(join(repo, 'a'), join(repo, 'link'), 'junction');
  const sorted = nodeFs.readdir(at).sort((a, b) => (a.name < b.name ? -1 : 1));
  expect(sorted).toEqual([{ name: 'AGENTS.md', kind: 'file' }, { name: 'a', kind: 'dir' }, { name: 'link', kind: 'link' }]);
  expect(nodeFs.stat(`${at}/link`)).toBe('dir');
  expect(nodeFs.realpath(`${at}/link`)).toBe(`${at}/a`);
});
