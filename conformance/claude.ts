/**
 * Compares honor with the installed Claude Code. A mock API on this machine records the request, so no
 * model is called, and a scratch home folder keeps the real settings and sign-in out of it.
 */
import { existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { toSlash } from '../src/cli/node-fs.ts';
import { claude } from '../src/specs/claude.ts';
import { onDisk } from '../test/disk.ts';
import type { Case } from '../test/harness.ts';
import { options } from './options.ts';
import { conform, exec, type Tool } from './run.ts';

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

/** The `.claude/rules` folder a file sits in, or null for any other file. */
const rulesFolder = (path: string): string | null => {
  const at = path.indexOf('/.claude/rules/');
  return at >= 0 && path.endsWith('.md') ? path.slice(0, at) : null;
};

/** Rule files arrive in the order the disk lists them, so each run of them from one folder is compared in path order. */
const show = (files: { path: string; text: string }[]): string => {
  const out: { path: string; text: string }[] = [];
  for (let i = 0; i < files.length; ) {
    let end = i + 1;
    const folder = rulesFolder(files[i]!.path);
    if (folder !== null) while (end < files.length && rulesFolder(files[end]!.path) === folder) end++;
    out.push(...files.slice(i, end).sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)));
    i = end;
  }
  return out.map((f) => `${f.path}\n${f.text}`).join('\n----\n');
};

/** The files of the last run in the order the real tool sent them. */
let lastOrder: string[] = [];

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

const tool: Tool = {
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
    const sent = filesIn(main.at(-1)!);
    lastOrder = sent.map((f) => f.path);
    return show(sent);
  },
  // Claude names a linked rule by the file it leads to.
  expected: (loaded) => show(loaded.map((f) => (/^(?:user-)?rules:/.test(f.unit.id) ? { ...f, path: toSlash(realpathSync.native(f.path)) } : f))),
};
await conform(tool);

/** Backs the claim that rule files load in the order the disk lists them, which `show` hides. */
async function diskOrderProbe(): Promise<void> {
  const { program } = options(process.argv.slice(2), tool.installed);
  const names = [...'hgfedcba'].map((c) => `${c}.md`);
  const c: Case = { files: { 'CLAUDE.md': 'ROOT', ...Object.fromEntries(names.map((n) => [`.claude/rules/${n}`, n])) }, expect: [] };
  const { base, repo, home } = onDisk(c);
  try {
    const env = { PATH: process.env.PATH ?? '', HOME: home };
    await tool.actual({ base, repo, home, cwd: repo, target: null, env }, program);
    const real = lastOrder.filter((p) => rulesFolder(p) !== null).map((p) => p.slice(p.lastIndexOf('/') + 1));
    const listed = (await exec('ls', ['-U', join(repo, '.claude', 'rules')])).stdout.trim().split('\n');
    const same = JSON.stringify(real) === JSON.stringify(listed);
    console.log(`${same ? 'same' : 'DIFFERS'}   rule order follows the disk listing (${real.join(' ')}; ls -U: ${listed.join(' ')})`);
    if (!same) process.exitCode = 1;
  } finally {
    rmSync(base, { recursive: true, force: true, maxRetries: 5 });
  }
}
// ls -U needs a Unix shell; the other fixtures already run everywhere.
if (process.platform !== 'win32' && process.argv.slice(2).filter((a) => a !== '--program').length === 0) await diskOrderProbe();
server.close();
