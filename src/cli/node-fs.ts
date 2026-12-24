import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import type { ReadOnlyFs } from '../core/types.ts';

export const toSlash = (path: string): string => (process.platform === 'win32' ? path.replaceAll('\\', '/') : path);

/** The only module that touches the disk. It has no way to write. */
export const nodeFs: ReadOnlyFs = {
  stat(path) {
    try {
      const stats = statSync(path);
      return stats.isFile() ? 'file' : stats.isDirectory() ? 'dir' : 'other';
    } catch {
      return null;
    }
  },
  readFile: (path) => readFileSync(path),
  realpath: (path) => toSlash(realpathSync.native(path)),
  readdir: (path) =>
    readdirSync(path, { withFileTypes: true }).map((entry) => ({
      name: entry.name,
      kind: entry.isSymbolicLink() ? 'link' : entry.isDirectory() ? 'dir' : entry.isFile() ? 'file' : 'other',
    })),
};
