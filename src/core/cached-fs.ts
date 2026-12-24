import type { ReadOnlyFs } from './types.ts';

type Answer<T> = { value: T } | { error: unknown };

function remember<T>(ask: (path: string) => T): (path: string) => T {
  const known = new Map<string, Answer<T>>();
  return (path) => {
    let answer = known.get(path);
    if (!answer) {
      try {
        answer = { value: ask(path) };
      } catch (error) {
        answer = { error };
      }
      known.set(path, answer);
    }
    if ('error' in answer) throw answer.error;
    return answer.value;
  };
}

/** Asks the disk once per path, so many compiles of one repo cost little more than one. */
export function cachedFs(fs: ReadOnlyFs): ReadOnlyFs {
  const readdir = remember((path) => fs.readdir(path));
  return {
    stat: remember((path) => fs.stat(path)),
    readFile: remember((path) => fs.readFile(path)),
    realpath: remember((path) => fs.realpath(path)),
    readdir: (path) => [...readdir(path)], // callers sort the list in place
  };
}
