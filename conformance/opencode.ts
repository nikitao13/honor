/**
 * Compares honor with the installed OpenCode. A mock OpenAI-compatible API on this machine
 * records the request, so no model is called, and a scratch home folder keeps the real
 * settings and credentials out of it.
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { toSlash } from '../src/cli/node-fs.ts';
import { opencode } from '../src/specs/opencode.ts';
import { conform, exec } from './run.ts';

function runProcess(cmd: string, args: string[], options: { cwd: string; env: Record<string, string>; timeout: number }): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd: options.cwd, env: options.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d: Buffer) => { stderr += d.toString(); });
    const timer = setTimeout(() => { child.kill(); reject(new Error(`timed out after ${options.timeout}ms: ${stderr}`)); }, options.timeout);
    child.on('error', (err) => { clearTimeout(timer); reject(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`exited ${code}: ${stderr}`));
    });
  });
}

type Part = { type?: string; text?: string };
type Message = { role: string; content?: string | Part[] | null; tool_calls?: unknown[] };
type Body = { messages?: Message[]; tools?: { function?: { name?: string } }[]; stream?: boolean; model?: string };

const requests = new Map<string, Body[]>();
const targets = new Map<string, string | null>();

const server = createServer((request, response) => {
  let text = '';
  request.on('data', (chunk) => { text += chunk; });
  request.on('end', () => {
    const id = request.url!.split('/')[1]!;
    const body = JSON.parse(text) as Body;
    requests.get(id)?.push(body);
    const target = targets.get(id);
    const hasToolResult = (body.messages ?? []).some((m) => m.role === 'tool');
    const readTool = body.tools?.find((t) => t.function?.name === 'read')?.function?.name;
    const doRead = Boolean(target && readTool && !hasToolResult);

    response.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (chunk: Record<string, unknown>) => response.write(`data: ${JSON.stringify(chunk)}\n\n`);
    if (doRead) {
      send({
        id: '1', object: 'chat.completion.chunk', model: body.model ?? 'm',
        choices: [{
          index: 0,
          delta: {
            role: 'assistant',
            tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: readTool, arguments: JSON.stringify({ path: target }) } }],
          },
          finish_reason: null,
        }],
      });
      send({
        id: '1', object: 'chat.completion.chunk', model: body.model ?? 'm',
        choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      });
    } else {
      send({
        id: '1', object: 'chat.completion.chunk', model: body.model ?? 'm',
        choices: [{ index: 0, delta: { role: 'assistant', content: 'ok' }, finish_reason: null }],
      });
      send({
        id: '1', object: 'chat.completion.chunk', model: body.model ?? 'm',
        choices: [{ index: 0, delta: {}, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      });
    }
    response.write('data: [DONE]\n\n');
    response.end();
  });
});
await new Promise<void>((done) => { server.listen(0, '127.0.0.1', done); });
const { port } = server.address() as AddressInfo;
let count = 0;

const show = (files: { path: string; text: string }[]): string => files.map((f) => `${f.path}\n${f.text}`).join('\n----\n');

const PREFIX = 'Instructions from: ';

/** Extract `Instructions from: <path>\n<content>` blocks from a message text. */
function parseBlocks(text: string): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  if (!text.startsWith(PREFIX)) return out;
  const parts = text.split(/\n\n(?=Instructions from: )/);
  for (const part of parts) {
    if (!part.startsWith(PREFIX)) continue;
    const nl = part.indexOf('\n');
    if (nl < 0) {
      out.push({ path: toSlash(part.slice(PREFIX.length)), text: '' });
    } else {
      out.push({ path: toSlash(part.slice(PREFIX.length, nl)), text: part.slice(nl + 1) });
    }
  }
  return out;
}

function filesIn(body: Body): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  for (const msg of body.messages ?? []) {
    const texts = typeof msg.content === 'string'
      ? [msg.content]
      : Array.isArray(msg.content) ? msg.content.map((p) => p.text ?? '') : [];
    for (const t of texts) {
      // System message joins sections with \n\n; find any section starting with `Instructions from: `
      const idx = t.indexOf(PREFIX);
      if (idx < 0) continue;
      if (idx === 0) {
        out.push(...parseBlocks(t));
      } else {
        // In the system prompt, instruction discovery is a standalone section separated by \n\n.
        // Extract from the first `Instructions from: ` at line start until a non-instruction section.
        const match = /(?:^|\n\n)(Instructions from: [\s\S]*)/.exec(t);
        if (!match) continue;
        // Stop before built-in environment section if present
        const section = match[1]!.split(/\n\n(?=(?:Today's date:|Here is some useful information|<env>|# |You are ))/)[0]!;
        out.push(...parseBlocks(section));
      }
    }
  }
  return out;
}

function cleanParentEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v === undefined) continue;
    if (/^(XDG_|OPENCODE_)/i.test(k)) continue;
    out[k] = v;
  }
  return out;
}

await conform({
  spec: opencode,
  parallel: 4,
  installed: process.platform === 'win32'
    ? join(process.env.APPDATA ?? '', 'npm', 'node_modules', '@opencode', 'cli', 'bin', 'opencode.exe')
    : 'opencode',
  version: async (program) => {
    const { stdout } = await exec(program, ['--version'], {
      env: { ...cleanParentEnv(), HOME: process.env.TEMP ?? '/tmp', USERPROFILE: process.env.TEMP ?? '/tmp', XDG_DATA_HOME: process.env.TEMP ?? '/tmp' },
    });
    return stdout.trim().replace(/^opencode\s+v?/i, '');
  },
  async actual({ repo, home, cwd, target, env }, program) {
    const id = String(count++);
    requests.set(id, []);
    targets.set(id, target);

    // OpenCode validates `.git` directories with git itself, which requires `objects` and `refs`.
    for (let dir = cwd; dir.startsWith(repo); dir = join(dir, '..')) {
      const dotGit = join(dir, '.git');
      if (existsSync(join(dotGit, 'HEAD'))) {
        mkdirSync(join(dotGit, 'objects'), { recursive: true });
        mkdirSync(join(dotGit, 'refs'), { recursive: true });
      }
      if (dir === repo) break;
    }

    const providerConfig = JSON.stringify({
      provider: {
        mock: {
          npm: '@ai-sdk/openai-compatible',
          name: 'mock',
          options: { baseURL: `http://127.0.0.1:${port}/${id}/v1`, apiKey: 'x' },
          models: { m: { name: 'm' } },
        },
      },
      model: 'mock/m',
    });

    await runProcess(program,['run', '--standalone', 'hi'], {
      cwd,
      timeout: 90_000,
      env: {
        ...cleanParentEnv(),
        APPDATA: join(home, 'AppData', 'Roaming'),
        LOCALAPPDATA: join(home, 'AppData', 'Local'),
        OPENCODE_DISABLE_MODELS_FETCH: '1',
        OPENCODE_CONFIG_CONTENT: providerConfig,
        ...env,
      },
    });
    const reqs = requests.get(id)!;
    const main = reqs.filter((b) => (b.tools ?? []).length > 0);
    if (main.length === 0) throw new Error('no request with tools reached the mock API');
    if (process.env.DUMP) writeFileSync(join(process.env.DUMP, `${id}.json`), JSON.stringify(main, null, 1));
    return show(filesIn(main.at(-1)!));
  },
  expected: show,
});
server.close();
