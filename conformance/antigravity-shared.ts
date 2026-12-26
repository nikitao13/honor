/** What the suites of the `agy` program and of the Antigravity desktop app share: the mock model and how rules are read from a prompt. */
import { readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, posix } from 'node:path';
import { readFrontmatter } from '../src/core/frontmatter.ts';
import type { CompiledContext } from '../src/core/types.ts';
import type { Bench, Loaded } from './run.ts';

export const KEY = 'dummy';
const DECIDES = 'The following are conditional rules, formatted as:';
const NAMED = 'The following user-defined rules exceeded the rules token budget';
const CUT = /\n?<truncated \d+ bytes>$/;
const REPLY = { candidates: [{ index: 0, content: { role: 'model', parts: [{ text: 'ok' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };

interface Content { parts?: { text?: string }[] }

/** One request to the model. A request without tools is not the conversation, but a side job such as naming it. */
interface Prompt { text: string; tools: boolean }

export interface Mock { server: Server; url: string; prompts: Prompt[]; problems: string[] }

export async function mock(): Promise<Mock> {
  const out: Mock = { server: createServer(), url: '', prompts: [], problems: [] };
  out.server.on('request', (request, response) => {
    // Only the dummy key may arrive here, never the account of the person who runs this.
    const { authorization = `Bearer ${KEY}`, 'x-goog-api-key': key = KEY } = request.headers;
    if (authorization !== `Bearer ${KEY}` || key !== KEY) out.problems.push('a request carried a real sign-in');
    let text = '';
    request.on('data', (chunk) => { text += chunk; });
    request.on('end', () => {
      const url = request.url ?? '';
      const json = (value: unknown) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value));
      if (url.includes('countTokens')) return json({ totalTokens: 1 });
      if (!url.includes('enerateContent')) return json({ models: [] });
      const { systemInstruction, contents = [], tools } = JSON.parse(text) as { systemInstruction?: Content; contents?: Content[]; tools?: unknown[] };
      const parts = [systemInstruction, ...contents].flatMap((content) => content?.parts ?? []);
      out.prompts.push({ text: parts.map((part) => part.text ?? '').join('\n'), tools: (tools ?? []).length > 0 });
      return url.includes('stream') ? response.writeHead(200, { 'content-type': 'text/event-stream' }).end(`data: ${JSON.stringify(REPLY)}\r\n\r\n`) : json(REPLY);
    });
  });
  await new Promise<void>((done) => { out.server.listen(0, '127.0.0.1', done); });
  out.url = `http://127.0.0.1:${(out.server.address() as AddressInfo).port}`;
  return out;
}

/** One line for each rule, so that a difference names the file. */
const line = (kind: string, path: string, text: string): string => JSON.stringify([kind, path, text]);

export function rulesIn(text: string, { repo, home }: Bench): string {
  const start = text.indexOf('<user_rules>');
  if (start < 0) return '';
  const all = text.slice(start, text.indexOf('</user_rules>', start));
  const short = (path: string): string => {
    const plain = (p: string): string => p.replaceAll('\\', '/');
    const asPath = plain(decodeURIComponent(path.replace(/^file:\/\/(?=\/[A-Za-z]:)\/|^file:\/\//, '')));
    if (asPath.startsWith(`${plain(repo)}/`)) return asPath.slice(repo.length + 1);
    return asPath.startsWith(`${plain(home)}/`) ? `~/${asPath.slice(home.length + 1)}` : asPath;
  };
  const out: string[] = [];
  let at = 0;
  for (let open = all.indexOf('<RULE[', at); open >= 0; open = all.indexOf('<RULE[', at)) {
    const nameEnd = all.indexOf(']>\n', open);
    const name = all.slice(open + 6, nameEnd);
    const close = all.indexOf(`\n</RULE[${name}]>`, nameEnd + 2);
    const body = all.slice(nameEnd + 3, close);
    out.push(line('rule', name === 'user_global' ? name : short(name), body.replace(CUT, '<cut>')));
    at = close + name.length + 10;
  }
  const list = (kind: string, heading: string, form: RegExp): void => {
    const from = all.indexOf(heading, at);
    if (from < 0) return;
    const next = [DECIDES, NAMED].map((h) => all.indexOf(h, from + 1)).filter((i) => i > 0);
    const rows = [...all.slice(from, next.length > 0 ? Math.min(...next) : undefined).matchAll(form)];
    out.push(...rows.map((m) => line(kind, short(m[1]!), (m[2] ?? '').trim())).sort());
  };
  list('decides', DECIDES, /^- (file:\S+?\.md):(.*)$/gm);
  list('named', NAMED, /^- (.+?\.md)(?:: (.*))?$/gm);
  return out.join('\n');
}

/** The text of a root file with what it imports in place, from the parts honor says are loaded. */
function pasted(root: Loaded, loaded: Loaded[]): string {
  const cut = (l: Loaded | undefined): boolean => l?.unit.status === 'TRUNCATED';
  const inside: Loaded[] = [];
  const text = root.text.replace(/@\[[^\]]*\]\(([^)]+)\)/g, (written, path: string) => {
    const home = /^(.*)\/\.gemini\//.exec(root.path)?.[1];
    const at = path.startsWith('~/') ? `${home}/${path.slice(2)}` : posix.join(posix.dirname(root.path), path);
    const child = loaded.find((l) => l.path === at);
    if (!child) return written;
    inside.push(child);
    return child.text.replace(/^---\n[\s\S]*?\n---\n/, '').trim();
  });
  return cut(root) || inside.some(cut) ? `${text.replace(/\n$/, '')}<cut>` : text;
}

const describe = (path: string): string => {
  const { fields } = readFrontmatter(readFileSync(path, 'utf8'));
  return typeof fields.description === 'string' ? fields.description : '';
};

export function expected(loaded: Loaded[], result: CompiledContext, { repo, home }: Bench): string {
  const leading = /^~\/\.gemini\/(?:config\/)?[^/]+$/;
  const onDisk = (path: string): string => (path.startsWith('~/') ? join(home, path.slice(2)) : join(repo, path));
  const listed = (kind: string, code: string): string[] => result.units
    .filter((u) => u.reason.code === code && !u.importedFrom)
    .map((u) => line(kind, u.path, describe(onDisk(u.path)))).sort();
  return [
    ...loaded.filter((l) => !l.unit.importedFrom).map((l) => line('rule', leading.test(l.unit.path) ? 'user_global' : l.unit.path, pasted(l, loaded))),
    ...listed('decides', 'agent-decides'),
    ...listed('named', 'path-only'),
  ].join('\n');
}
