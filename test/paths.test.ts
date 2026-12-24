import { describe, expect, test } from 'vitest';
import { ancestors, isOutside, join, parent, relative } from '../src/core/paths.ts';

describe('paths', () => {
  test.each([
    ['/a/b', 'c', '/a/b/c'],
    ['/a/b', '../c', '/a/c'],
    ['/a', '../../..', '/'],
    ['/a', '/x/./y', '/x/y'],
    ['C:/a', '..', 'C:/'],
    ['C:/a', '../..', 'C:/'],
    ['C:/a', 'D:/x', 'D:/x'],
    ['//server/share/a', '../b', '//server/share/b'],
  ])('join %s + %s', (dir, path, expected) => {
    expect(join(dir, path)).toBe(expected);
  });

  test('ancestors stop at the filesystem root', () => {
    expect(ancestors('/a/b')).toEqual(['/a/b', '/a', '/']);
    expect(ancestors('C:/a')).toEqual(['C:/a', 'C:/']);
    expect(ancestors('//server/share/a')).toEqual(['//server/share/a', '//server/share']);
    expect(parent('/')).toBeNull();
  });

  test('relative', () => {
    expect(relative('/a', '/a')).toBe('');
    expect(relative('/', '/a')).toBe('a');
    expect(relative('/a/b', '/a/c/d')).toBe('../c/d');
    expect(isOutside('..x/y')).toBe(false);
    expect(isOutside('../y')).toBe(true);
  });
});
