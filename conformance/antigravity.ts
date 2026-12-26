/**
 * Compares honor with what the `agy` program puts in its system prompt. A mock model on this machine takes the request,
 * so no account is needed. The desktop app ships the same rule code in its own engine, which this does not run: it
 * signs in with the user's own account.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join, posix } from 'node:path';
import { readFrontmatter } from '../src/core/frontmatter.ts';
import { antigravity } from '../src/specs/antigravity.ts';
import { type Bench, conform, exec, type Loaded } from './run.ts';

const DECIDES = 'The following are conditional rules, formatted as:';
const NAMED = 'The following user-defined rules exceeded the rules token budget';
const CUT = /\n?<truncated \d+ bytes>$/;
const REPLY = { candidates: [{ index: 0, content: { role: 'model', parts: [{ text: 'ok' }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 1, candidatesTokenCount: 1, totalTokenCount: 2 } };

interface Mock { server: Server; url: string; prompts: string[]; problems: string[] }

async function mock(): Promise<Mock> {
  const out: Mock = { server: createServer(), url: '', prompts: [], problems: [] };
  out.server.on('request', (request, response) => {
    // Only the dummy key may arrive here, never the account of the person who runs this.
    if (request.headers.authorization !== undefined) out.problems.push('a request carried a real sign-in');
    let text = '';
    request.on('data', (chunk) => { text += chunk; });
    request.on('end', () => {
      const url = request.url ?? '';
      const json = (value: unknown) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(value));
      if (url.includes('countTokens')) return json({ totalTokens: 1 });
      if (!url.includes('enerateContent')) return json({ models: [] });
      const { systemInstruction } = JSON.parse(text) as { systemInstruction?: { parts?: { text?: string }[] } };
      out.prompts.push((systemInstruction?.parts ?? []).map((part) => part.text ?? '').join('\n'));
      return url.includes('stream') ? response.writeHead(200, { 'content-type': 'text/event-stream' }).end(`data: ${JSON.stringify(REPLY)}\r\n\r\n`) : json(REPLY);
    });
  });
  await new Promise<void>((done) => { out.server.listen(0, '127.0.0.1', done); });
  out.url = `http://127.0.0.1:${(out.server.address() as AddressInfo).port}`;
  return out;
}

async function prompt({ cwd, home, env }: Bench, program: string): Promise<string> {
  const settings = join(home, '.gemini/antigravity-cli');
  mkdirSync(settings, { recursive: true });
  writeFileSync(join(settings, 'settings.json'), JSON.stringify({ modelProvider: 'gemini' }));
  const model = await mock();
  try {
    await new Promise<void>((done, fail) => {
      const child = spawn(program, ['--no-server', '-p', 'hi'], {
        cwd, stdio: ['ignore', 'ignore', 'pipe'], timeout: 60_000,
        env: { ...env, APPDATA: join(home, 'appdata'), LOCALAPPDATA: join(home, 'localappdata'), GEMINI_API_KEY: 'dummy', GOOGLE_GEMINI_BASE_URL: model.url, AGY_CLI_DISABLE_AUTO_UPDATE: '1' },
      });
      let errors = '';
      child.stderr.on('data', (chunk) => { errors += chunk; });
      child.on('error', fail);
      child.on('close', (code) => (code === 0 ? done() : fail(new Error(`exit code ${code}: ${errors}`))));
    });
  } finally {
    model.server.close();
    model.server.closeAllConnections();
  }
  if (model.problems.length > 0) throw new Error(model.problems[0]);
  if (model.prompts.length === 0) throw new Error('no request reached the mock');
  return model.prompts[0]!;
}

/** One line for each rule, so that a difference names the file. */
const line = (kind: string, path: string, text: string): string => JSON.stringify([kind, path, text]);

function rulesIn(text: string, { repo, home }: Bench): string {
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

await conform({
  spec: antigravity,
  parallel: 5,
  installed: 'agy',
  version: async (program) => (await exec(program, ['--version'])).stdout.trim(),
  async actual(bench, program) {
    return rulesIn(await prompt(bench, program), bench);
  },
  expected(loaded, result, { repo, home }) {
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
  },
});
