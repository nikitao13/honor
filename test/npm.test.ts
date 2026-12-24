import { expect, test } from 'vitest';
import { npm } from '../conformance/npm.ts';

test('npm starts on every system, and an argument with spaces stays one argument', () => {
  expect(npm(['--version']).trim()).toMatch(/^\d+\.\d+\.\d+/);
  expect(npm(['config', 'get', 'prefix', '--prefix', process.platform === 'win32' ? 'C:\\a b' : '/a b']).trim()).toMatch(/a b$/);
}, 30_000);
