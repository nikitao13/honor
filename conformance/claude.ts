/**
 * Compares honor with the installed Claude Code. A mock API on this machine records the request, so no
 * model is called, and a scratch home folder keeps the real settings and sign-in out of it.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { toSlash } from '../src/cli/node-fs.ts';
import { claude } from '../src/specs/claude.ts';
import { conform, exec } from './run.ts';

type Block = { type: string; text?: string; content?: unknown };
type Body = { tools?: { name: string }[]; messages?: { role: string; content: string | Block[] }[]; stream?: boolean; model?: string };

const requests = new Map<string, Body[]>();
const targets = new Map<string, string | null>();

/** Asks for one Read of the target, then ends the turn. */
const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk) => { text += chunk; });
  request.on('end', () => {
    const id = request.url!.split('/')[1]!;
    if (!request.url!.includes('/v1/messages') || request.url!.includes('count_tokens')) {
      response.writeHead(200, { 'content-type': 'application/json' }).end('{"input_tokens":1}');
      return;
    }
    const body = JSON.parse(text) as Body;
    requests.get(id)?.push(body);
    const target = targets.get(id);
    const read = target && body.tools?.some((t) => t.name === 'Read') && !JSON.stringify(body.messages).includes('"tool_result"');
    const block = read ? { type: 'tool_use', id: 'toolu_1', name: 'Read', input: {} } : { type: 'text', text: '' };
    const delta = read ? { type: 'input_json_delta', partial_json: JSON.stringify({ file_path: target }) } : { type: 'text_delta', text: 'ok' };
    const stop = { stop_reason: read ? 'tool_use' : 'end_turn', stop_sequence: null };
    const message = { id: 'm', type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } };
    if (!body.stream) {
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...message, ...stop, content: [{ type: 'text', text: 'ok' }] }));
      return;
    }
    response.writeHead(200, { 'content-type': 'text/event-stream' });
    const events: [string, object][] = [
      ['message_start', { message }], ['content_block_start', { index: 0, content_block: block }], ['content_block_delta', { index: 0, delta }],
      ['content_block_stop', { index: 0 }], ['message_delta', { delta: stop, usage: { output_tokens: 1 } }], ['message_stop', {}],
    ];
    for (const [type, data] of events) response.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    response.end();
  });
});
await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
const { port } = server.address() as AddressInfo;
let count = 0;

/** Rule files arrive in the order the disk lists them, so each run of them is compared in path order. */
const show = (files: { path: string; text: string }[]): string => {
  const rule = (f: { path: string }): boolean => /\/rules\/[^]*\.md$/.test(f.path);
  const out: { path: string; text: string }[] = [];
  for (let i = 0; i < files.length; ) {
    let end = i + 1;
    if (rule(files[i]!)) while (end < files.length && rule(files[end]!) && files[end]!.path.slice(0, files[end]!.path.lastIndexOf('/rules/')) === files[i]!.path.slice(0, files[i]!.path.lastIndexOf('/rules/'))) end++;
    out.push(...files.slice(i, end).sort((a, b) => (a.path < b.path ? -1 : 1)));
    i = end;
  }
  return out.map((f) => `${f.path}\n${f.text}`).join('\n----\n');
};

const START = /^<system-reminder>\nCodebase and user instructions are shown below\.[^\n]*\n\n([\s\S]*)\n<\/system-reminder>\s*$/;
const HEADING = /(?:^|\n\n)Contents of (.+) \((?:project instructions|user's private)[^\n]*\):\n\n/;
/** Nested AGENTS.md files arrive through a built-in hook, in one block. */
const HOOK = /^tool\.call hook additional context: (?=Contents of )/;
const ON_READ = /^<system-reminder>\nContents of (.+?):\n\n([\s\S]*)\n<\/system-reminder>\s*$/;

/** Instruction files in the order the model sees them. */
function filesIn(body: Body): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  const texts = (body.messages ?? []).flatMap((m) => (typeof m.content === 'string' ? [m.content] : m.content.map((b) => b.text ?? '')));
  for (const text of texts) {
    const parts = START.exec(text)?.[1]!.split(HEADING).slice(1) ?? [];
    for (let i = 0; i < parts.length; i += 2) out.push({ path: toSlash(parts[i]!), text: parts[i + 1]! });
    const hooked = HOOK.test(text) ? text.replace(HOOK, '').split(/(?:^|\n)Contents of (.+?):\n\n/).slice(1) : [];
    for (let i = 0; i < hooked.length; i += 2) out.push({ path: toSlash(hooked[i]!), text: hooked[i + 1]! });
    const nested = ON_READ.exec(text);
    if (nested) out.push({ path: toSlash(nested[1]!), text: nested[2]! });
  }
  return out;
}

await conform({
  spec: claude,
  parallel: 6,
  installed: 'claude',
  version: async (program) => (await exec(program, ['--version'])).stdout.trim(),
  async actual({ home, cwd, target, env }, program) {
    const id = String(count++);
    requests.set(id, []);
    targets.set(id, target);
    // The scratch folder is below the real home folder, whose own files must stay out.
    const config = env.CLAUDE_CONFIG_DIR ?? join(home, '.claude');
    const file = join(config, 'settings.json');
    const settings = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as { claudeMdExcludes?: string[] }) : {};
    const real = toSlash(homedir());
    const excludes = [...(settings.claudeMdExcludes ?? []), `${real}/.claude/**`, `${real}/*.md`];
    mkdirSync(config, { recursive: true });
    writeFileSync(file, JSON.stringify({ ...settings, claudeMdExcludes: excludes }));

    await exec(program, ['-p', 'hi', '--model', 'claude-sonnet-5-6', '--no-session-persistence'], {
      cwd,
      timeout: 90_000,
      env: {
        ...env, APPDATA: join(home, 'appdata'), LOCALAPPDATA: join(home, 'localappdata'),
        ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}/${id}`, ANTHROPIC_API_KEY: 'dummy',
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1',
        ...(process.env.CLAUDE_CODE_GIT_BASH_PATH ? { CLAUDE_CODE_GIT_BASH_PATH: process.env.CLAUDE_CODE_GIT_BASH_PATH } : {}),
      },
    });
    const main = requests.get(id)!.filter((b) => (b.tools ?? []).length > 0);
    if (main.length === 0) throw new Error('no request reached the mock API');
    if (process.env.DUMP) writeFileSync(join(process.env.DUMP, `${id}.json`), JSON.stringify(main, null, 1));
    return show(filesIn(main.at(-1)!));
  },
  expected: show,
});
server.close();
