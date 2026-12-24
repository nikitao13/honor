import { mkdirSync, mkdtempSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { type Case, type Content, entriesOf, textOf } from './harness.ts';

/** Writes a fixture to a new temporary directory. Throws if the system refuses to create links. */
export function onDisk(c: Case): { base: string; repo: string; home: string } {
  const base = realpathSync.native(mkdtempSync(join(tmpdir(), 'honor-')));
  const home = join(base, 'home');
  const repo = c.under ? join(home, 'repo') : join(base, 'repo');
  mkdirSync(repo, { recursive: true });
  mkdirSync(home, { recursive: true });
  const write = (top: string, [path, content]: [string, Content]): void => {
    const at = join(top, path);
    mkdirSync(dirname(at), { recursive: true });
    if (typeof content === 'object' && 'dir' in content) mkdirSync(at, { recursive: true });
    else if (typeof content === 'object' && 'link' in content) symlinkSync(content.link, at);
    else writeFileSync(at, textOf(content, repo, home)!);
  };
  const all = entriesOf(c);
  for (const entry of all.repo) write(repo, entry);
  for (const entry of all.home) write(home, entry);
  return { base, repo, home };
}
