import { describe, expect, test } from 'vitest';
import { compareRuns, parseRun } from '../conformance/drift-core.ts';

const output = (rows: string[]): string => ['Tool 1.0.0; spec verified against 1.0.0', ...rows, '1 same, 1 different or failed, 1 skipped (cannot be reproduced with the real tool)'].join('\n');
const differs = (name: string): string[] => ['DIFFERS  first difference at 3 (honor 9, real 9 characters)', '    honor "a"', '    real  "b"', `    ${name}`];

describe('parseRun', () => {
  test('reads same, skipped and multi-line results', () => {
    const run = parseRun(output(['same     one', ...differs('real thing'), 'skipped  three']));
    expect(run.version).toBe('Tool 1.0.0');
    expect([...run.results]).toEqual([['one', 'same'], ['real thing', 'DIFFERS'], ['three', 'skipped']]);
  });
  test('a name that looks like a detail line still counts as the name', () => {
    expect(parseRun(output(differs('honor and real'))).results.get('honor and real')).toBe('DIFFERS');
  });
  test('rejects a run that crashed before the summary', () => {
    expect(() => parseRun(output(['same     one']).replace(/\n\d+ same.*/, ''))).toThrow(/did not finish/);
    expect(() => parseRun('')).toThrow(/not a conformance run/);
  });
});

describe('compareRuns', () => {
  const run = (rows: string[]) => parseRun(output(rows));
  test('identical results are no drift', () => {
    expect(compareRuns(run(['same     a']), run(['same     a']))).toEqual({ changed: [], shared: [] });
  });
  test('a fixture that stopped matching is reported', () => {
    const drift = compareRuns(run(['same     a', 'same     b']), run(['same     a', ...differs('b')]));
    expect(drift.changed).toEqual([{ name: 'b', was: 'same', now: 'DIFFERS' }]);
  });
  test('a fixture that differs on both versions is shared, not drift', () => {
    expect(compareRuns(run(differs('b')), run(differs('b')))).toEqual({ changed: [], shared: ['b'] });
  });
  test('a fixture that appears or disappears is reported', () => {
    expect(compareRuns(run(['same     a']), run([])).changed).toEqual([{ name: 'a', was: 'same', now: 'missing' }]);
  });
});
