/**
 * Compares honor with what the engine of the Antigravity desktop app puts in a prompt. The app's gateway mode, made for
 * companies, sends the prompt to a mock on this machine with a dummy key, so no account is needed. Started by
 * `node conformance/drift.ts antigravity-app`, which downloads the app and cuts the engine off from the network.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import type { CompiledContext, ContextUnit } from '../src/core/types.ts';
import { antigravity } from '../src/specs/antigravity.ts';
import { expected, KEY, mock, rulesIn } from './antigravity-shared.ts';
import { ANTIGRAVITY_APP } from './drift-core.ts';
import { type Bench, conform, type Loaded } from './run.ts';

// On a computer in use the engine finds the person's own sign-in, even with another home folder.
const connected = Object.values(networkInterfaces()).flat().some((address) => !address!.internal);
if (process.platform !== 'linux' || connected) {
  console.error('This runs the engine only on Linux and without a network. Use `node conformance/drift.ts antigravity-app --verified-only`.');
  process.exit(64);
}

const MODEL = 'gemini-3.8-flash';
const version = process.env.ANTIGRAVITY_APP_VERSION ?? 'of an unknown version';
/** Nothing else runs in this network, and Linux hands out only ports from 32768 by itself. */
let nextPort = 20_000;

async function prompt({ cwd, home, env }: Bench, program: string): Promise<string> {
  const model = await mock();
  const port = nextPort;
  nextPort += 2;
  const temp = join(home, 'tmp');
  mkdirSync(temp);
  const engine = spawn(program, [
    '--standalone', '--override_ide_name', 'antigravity', '--subclient_type', 'hub', '--override_ide_version', version, '--override_user_agent_name', 'antigravity',
    '--http_server_port', String(port), '--https_server_port', String(port + 1), '--csrf_token', KEY, '--app_data_dir', 'antigravity',
    '--api_server_url', model.url, '--cloud_code_endpoint', model.url, '--disable_telemetry',
  ], {
    // The engine stops when its input closes.
    cwd, stdio: ['pipe', 'ignore', 'pipe'], detached: true,
    env: { ...env, TMPDIR: temp, AGY_LLM_GATEWAY_URL: model.url, AGY_LLM_GATEWAY_API_KEY: KEY, AGY_LLM_GATEWAY_WIRE_PROTOCOL: 'genai', AGY_LLM_GATEWAY_MODELS: MODEL },
  });
  let log = '';
  engine.stderr.on('data', (chunk) => { log += chunk; });
  const closed = new Promise<void>((done) => { engine.on('close', () => done()).on('error', (error) => { log += error; done(); }); });

  const call = async (method: string, body: unknown): Promise<Record<string, unknown>> => {
    const response = await fetch(`http://127.0.0.1:${port}/exa.language_server_pb.LanguageServerService/${method}`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-codeium-csrf-token': KEY }, body: JSON.stringify(body), signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    if (!response.ok) throw new Error(`${method} answered ${response.status}: ${text.slice(0, 200)}`);
    return JSON.parse(text) as Record<string, unknown>;
  };
  const until = async <T>(what: string, seconds: number, get: () => T | undefined | Promise<T | undefined>): Promise<T> => {
    for (const end = Date.now() + seconds * 1000; Date.now() < end; await wait(100)) {
      const value = await get();
      if (value !== undefined) return value;
      if (model.problems.length > 0) throw new Error(model.problems[0]);
      if (engine.exitCode !== null) break;
    }
    throw new Error(`${what} did not happen: ${log.split('\n').filter((l) => / E\d{4} /.test(l)).slice(-3).join('\n') || log.slice(-300)}`);
  };

  try {
    await until('the start of the engine', 30, () => call('Heartbeat', {}).catch(() => undefined));
    await call('SetWorkspaceTrust', { paths: [cwd], trusted: true });
    await call('AddTrackedWorkspace', { workspace: cwd });
    const { clientModelConfigs } = await call('GetCascadeModelConfigData', {}) as { clientModelConfigs?: { modelOrAlias: unknown }[] };
    const ask = async (): Promise<string> => {
      const { cascadeId } = await call('StartCascade', {
        source: 'CORTEX_TRAJECTORY_SOURCE_CASCADE_CLIENT', trajectoryType: 'CORTEX_TRAJECTORY_TYPE_CASCADE', workspaceUris: [pathToFileURL(cwd).href],
      });
      await call('SendUserCascadeMessage', { cascadeId, items: [{ text: 'hi' }], cascadeConfig: { plannerConfig: { requestedModel: clientModelConfigs?.[0]?.modelOrAlias } } });
      return (await until('a request to the model', 8, () => model.prompts.find((p) => p.tools))).text;
    };
    // On its first start the engine moves conversations into projects, which can end a new one before it asks the model.
    const text = await ask().catch(ask).catch(ask);
    if (model.problems.length > 0) throw new Error(model.problems[0]);
    return text;
  } finally {
    // Its process group, as the engine starts programs of its own.
    try { process.kill(-engine.pid!, 'SIGKILL'); } catch { /* already gone */ }
    await closed;
    model.server.close();
    model.server.closeAllConnections();
  }
}

/**
 * App 2.43.1 has an older rule for the shared budget than agy 1.6.4, which the spec describes. When the project files alone
 * are over the budget, it names every file from the home folder, also those that would still fit.
 */
function expectedInApp(loaded: Loaded[], result: CompiledContext, bench: Bench): string {
  const atHome = (unit: ContextUnit): boolean => unit.path.startsWith('~/');
  if (!result.units.some((u) => u.reason.code === 'path-only' && !u.importedFrom && !atHome(u))) return expected(loaded, result, bench);
  const units = result.units.map((u): ContextUnit => (u.order !== null && !u.importedFrom && atHome(u) ? { ...u, reason: { ...u.reason, code: 'path-only' } } : u));
  return expected(loaded.filter((l) => !atHome(l.unit)), { ...result, units }, bench);
}

await conform({
  spec: antigravity,
  other: { name: 'Antigravity app', verified: ANTIGRAVITY_APP.version },
  parallel: 4,
  installed: '',
  version: async () => version,
  async actual(bench, program) {
    return rulesIn(await prompt(bench, program), bench);
  },
  expected: expectedInApp,
});
