/**
 * Cursor is not compared with the real program yet. The editor and its agent send prompts to Cursor's own servers, so
 * unlike the other tools there is no way to capture what they load with a mock API, and no Cursor was available when
 * the spec was written. Every fixture is marked offline until someone adds a way to look at the real prompt.
 */
import { cursor } from '../src/specs/cursor.ts';
import { conform } from './run.ts';

await conform({
  spec: cursor,
  parallel: 1,
  installed: null,
  version: async () => 'not run',
  actual: async () => {
    throw new Error('Cursor cannot be run from here');
  },
  expected: () => '',
});
