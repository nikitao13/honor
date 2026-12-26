import { posix } from 'node:path';
import type { Environment, Platform, ReadOnlyFs, Scenario } from '../src/core/types.ts';
import antigravityCases from './fixtures/antigravity.json' with { type: 'json' };
import claudeCases from './fixtures/claude.json' with { type: 'json' };
import codexCases from './fixtures/codex.json' with { type: 'json' };
import grokBuildCases from './fixtures/grok-build.json' with { type: 'json' };
import opencodeCases from './fixtures/opencode.json' with { type: 'json' };
import piCases from './fixtures/pi.json' with { type: 'json' };

/** `repeat` writes `first`, then the text that many times, then `then`. */
export type Content = string | { fill: number } | { first?: string; repeat: string; times: number; then?: string } | { dir: true } | { link: string } | { unreadable: true };

export interface Case {
  /** The tool treats this repo differently on Windows. Its expectation is the one for Linux. */
  differsOnWindows?: true;
  home?: Record<string, Content>;
  files: Record<string, Content>;
  /** Kind of `.git` at the repo root. Default: a directory with a HEAD file. */
  git?: 'dir' | 'empty' | 'file' | 'none';
  /** Put the repo inside the home directory. */
  under?: boolean;
  env?: Record<string, string>;
  cwd?: string;
  target?: string;
  scope?: 'repo' | 'all';
  /** Cannot be reproduced against the real tool. */
  offline?: boolean;
  expect: string[];
}

const load = (json: unknown): [string, Case][] => Object.entries(json as Record<string, Case>);
export const casesFor: Record<string, [string, Case][]> = {
  antigravity: load(antigravityCases), claude: load(claudeCases), codex: load(codexCases), 'grok-build': load(grokBuildCases), opencode: load(opencodeCases), pi: load(piCases),
};
export const cases = casesFor.codex!;

/** `n` bytes of numbered lines ending in a newline. */
export function fill(n: number): string {
  let text = '';
  for (let i = 1; text.length < n; i++) text += `line ${i}\n`;
  return text.slice(0, n - 1).replace(/\n$/, '.') + '\n';
}

/** Replaces {{repo}}, {{repo:sub/path}} and {{home:sub/path}} with paths in the platform's own spelling. */
export function expand(text: string, repoNative: string, homeNative: string): string {
  const sep = repoNative.includes('\\') ? '\\' : '/';
  return text.replace(/\{\{(repo|home)(?::([^}]*))?\}\}/g, (_, top: string, sub?: string) => {
    const base = top === 'repo' ? repoNative : homeNative;
    return sub ? base + sep + sub.replaceAll('/', sep) : base;
  });
}

export function textOf(content: Content, repoNative: string, homeNative = ''): string | null {
  if (typeof content === 'string') return expand(content, repoNative, homeNative);
  if ('fill' in content) return fill(content.fill);
  if ('repeat' in content) return (content.first ?? '') + content.repeat.repeat(content.times) + (content.then ?? '');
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
    else if (typeof content === 'object' && 'link' in content) this.nodes.set(path, { kind: 'link', to: posix.normalize(`${parent}/${content.link}`) });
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
  const repo = c.under ? `${base}/home/repo` : `${base}/repo`;
  const native = platform === 'win32' ? repo.replaceAll('/', '\\') : repo;
  const fs = new MemFs();
  fs.add(repo, { dir: true });
  const all = entriesOf(c);
  for (const [path, content] of all.repo) fs.add(`${repo}/${path}`, content, native);
  for (const [path, content] of all.home) fs.add(`${base}/home/${path}`, content, native);
  const scenario: Scenario = { root: repo, launchDir: c.cwd ? `${repo}/${c.cwd}` : repo, scope: c.scope ?? 'all' };
  if (c.target) scenario.target = `${repo}/${c.target}`;
  const homeNative = platform === 'win32' ? `${base}/home`.replaceAll('/', '\\') : `${base}/home`;
  const vars = Object.fromEntries(Object.entries(c.env ?? {}).map(([k, v]) => [k, expand(v, native, homeNative)]));
  return { env: { fs, home: `${base}/home`, env: vars, platform }, scenario, fs };
}

/** Looks up names without regard to case, and keeps the spelling that was asked for, as macOS and Windows do. */
export function ignoringCase(real: ReadOnlyFs): ReadOnlyFs {
  const folded = (path: string): string => {
    const at = path.lastIndexOf('/');
    const list = at >= 0 ? real.readdir(path.slice(0, at) || '/') : [];
    const hit = list.find((e) => e.name.toLowerCase() === path.slice(at + 1).toLowerCase());
    return hit ? `${path.slice(0, at)}/${hit.name}` : path;
  };
  return { readdir: (p) => real.readdir(p), stat: (p) => real.stat(folded(p)), readFile: (p) => real.readFile(folded(p)), realpath: (p) => p };
}
