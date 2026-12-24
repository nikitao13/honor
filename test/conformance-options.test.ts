import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { options } from '../conformance/options.ts';

test('uses the installed program and every fixture by default', () => {
  expect(options([], 'claude')).toEqual({ program: 'claude', only: [] });
});

test('takes a program path and fixture names in any order', () => {
  const path = resolve('/App Folder/claude.exe');
  expect(options(['load order', '--program', path, 'imports'], 'claude')).toEqual({ program: path, only: ['load order', 'imports'] });
});

test('makes a relative path absolute, because fixtures run in other folders', () => {
  expect(options(['--program', './bin/claude'], 'claude').program).toBe(resolve('bin/claude'));
  expect(options(['--program', 'claude-beta'], 'claude').program).toBe('claude-beta');
});

test('rejects an empty path and unknown options', () => {
  expect(() => options(['--program='], 'claude')).toThrow('--program needs a path');
  expect(() => options(['--programme', 'x'], 'claude')).toThrow(/--programme/);
});

test('rejects a program path for a tool that is not run as a program', () => {
  expect(() => options(['--program', 'x'], null)).toThrow('--program does not apply to this tool');
  expect(options(['load order'], null)).toEqual({ program: '', only: ['load order'] });
});
