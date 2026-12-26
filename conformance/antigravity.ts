/**
 * Compares honor with what the `agy` program puts in its system prompt. A mock model on this machine takes the request,
 * so no account is needed. The desktop app has an engine of its own, which antigravity-app.ts compares.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { antigravity } from '../src/specs/antigravity.ts';
import { expected, KEY, mock, rulesIn } from './antigravity-shared.ts';
import { type Bench, conform, exec } from './run.ts';

async function prompt({ cwd, home, env }: Bench, program: string): Promise<string> {
  const settings = join(home, '.gemini/antigravity-cli');
  mkdirSync(settings, { recursive: true });
  writeFileSync(join(settings, 'settings.json'), JSON.stringify({ modelProvider: 'gemini' }));
  const model = await mock();
  try {
    await new Promise<void>((done, fail) => {
      const child = spawn(program, ['--no-server', '-p', 'hi'], {
        cwd, stdio: ['ignore', 'ignore', 'pipe'], timeout: 60_000,
        env: { ...env, APPDATA: join(home, 'appdata'), LOCALAPPDATA: join(home, 'localappdata'), GEMINI_API_KEY: KEY, GOOGLE_GEMINI_BASE_URL: model.url, AGY_CLI_DISABLE_AUTO_UPDATE: '1' },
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
  return model.prompts[0]!.text;
}

await conform({
  spec: antigravity,
  parallel: 5,
  installed: 'agy',
  version: async (program) => (await exec(program, ['--version'])).stdout.trim(),
  async actual(bench, program) {
    return rulesIn(await prompt(bench, program), bench);
  },
  expected,
});
