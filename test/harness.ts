import type { Environment, Platform, ReadOnlyFs, Scenario } from '../src/core/types.ts';
import codexCases from './fixtures/codex.json' with { type: 'json' };

export type Content = string | { fill: number } | { dir: true } | { link: string } | { unreadable: true };

export interface Case {
  home?: Record<string, Content>;
  files: Record<string, Content>;
  /** Kind of `.git` at the repo root. Default: a directory with a HEAD file. */
  git?: 'dir' | 'empty' | 'file' | 'none';
  cwd?: string;
  target?: string;
  scope?: 'repo' | 'all';
  /** Cannot be reproduced against the real tool. */
  offline?: boolean;
  expect: string[];
}

export const cases = Object.entries(codexCases as unknown as Record<string, Case>);

/** `n` bytes of numbered lines ending in a newline. */
export function fill(n: number): string {
  let text = '';
  for (let i = 1; text.length < n; i++) text += `line ${i}\n`;
  return text.slice(0, n - 1).replace(/\n$/, '.') + '\n';
}

export function textOf(content: Content, repoNative: string): string | null {
  if (typeof content === 'string') {
    const sep = repoNative.includes('\\') ? '\\' : '/';
    return content.replace(/\{\{repo(?::([^}]*))?\}\}/g, (_, sub?: string) => (sub ? repoNative + sep + sub.replaceAll('/', sep) : repoNative));
  }
  if ('fill' in content) return fill(content.fill);
  return null;
}

export function entriesOf(c: Case): { repo: [string, Content][]; home: [string, Content][] } {
  const repo = Object.entries(c.files);
  if (c.git === 'file') repo.push(['.git', 'gitdir: elsewhere\n']);
  else if (c.git === 'empty') repo.push(['.git', { dir: true }]);
  else if (c.git !== 'none') repo.push(['.git/HEAD', 'ref: refs/heads/main\n']);
  return { repo, home: Object.entries(c.home ?? {}) };
}

type Node = { kind: 'dir' } | { kind: 'file'; bytes: Uint8Array } | { kind: 'link'; to: string } | { kind: 'unreadable' };

export class MemFs implements ReadOnlyFs {
  nodes = new Map<string, Node>();
  reversed = false;

  add(path: string, content: Content, repoNative = ''): void {
    const parent = path.slice(0, path.lastIndexOf('/'));
    if (parent && !this.nodes.has(parent)) this.add(parent, { dir: true });
    if (typeof content === 'object' && 'dir' in content) this.nodes.set(path, { kind: 'dir' });
    else if (typeof content === 'object' && 'link' in content) this.nodes.set(path, { kind: 'link', to: `${parent}/${content.link}` });
    else if (typeof content === 'object' && 'unreadable' in content) this.nodes.set(path, { kind: 'unreadable' });
    else this.nodes.set(path, { kind: 'file', bytes: new TextEncoder().encode(textOf(content, repoNative)!) });
  }

  /** Follows links in every path component. */
  realpath(path: string): string {
    let real = '';
    for (const part of path.split('/').slice(path.startsWith('/') ? 1 : 0)) {
      real = path.startsWith('/') || real ? `${real}/${part}` : part;
      const node = this.nodes.get(real);
      if (node?.kind === 'link') real = this.realpath(node.to);
    }
    return real;
  }

  private resolve(path: string): Node | undefined {
    return this.nodes.get(this.realpath(path));
  }

  stat(path: string): 'file' | 'dir' | 'other' | null {
    const node = this.resolve(path);
    if (!node) return null;
    return node.kind === 'dir' ? 'dir' : 'file';
  }

  readFile(path: string): Uint8Array {
    const node = this.resolve(path);
    if (node?.kind !== 'file') throw new Error(`cannot read ${path}`);
    return node.bytes;
  }

  readdir(path: string): ReturnType<ReadOnlyFs['readdir']> {
    const out: ReturnType<ReadOnlyFs['readdir']> = [];
    for (const [key, node] of this.nodes) {
      if (!key.startsWith(path + '/') || key.slice(path.length + 1).includes('/')) continue;
      const kind = node.kind === 'unreadable' ? 'file' : node.kind;
      out.push({ name: key.slice(path.length + 1), kind });
    }
    return this.reversed ? out.reverse() : out;
  }
}

export function inMemory(c: Case, platform: Platform = 'linux'): { env: Environment; scenario: Scenario; fs: MemFs } {
  const base = platform === 'win32' ? 'C:/w' : '/w';
  const repo = `${base}/repo`;
  const native = platform === 'win32' ? repo.replaceAll('/', '\\') : repo;
  const fs = new MemFs();
  fs.add(repo, { dir: true });
  const all = entriesOf(c);
  for (const [path, content] of all.repo) fs.add(`${repo}/${path}`, content, native);
  for (const [path, content] of all.home) fs.add(`${base}/home/${path}`, content, native);
  const scenario: Scenario = { root: repo, launchDir: c.cwd ? `${repo}/${c.cwd}` : repo, scope: c.scope ?? 'all' };
  if (c.target) scenario.target = `${repo}/${c.target}`;
  return { env: { fs, home: `${base}/home`, env: {}, platform }, scenario, fs };
}
