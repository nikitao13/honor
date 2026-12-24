/**
 * Compares honor with `grok inspect --json`, which lists the instruction files the terminal tool would send,
 * without signing in or calling a model. Each fixture runs in a scratch folder with its own home folder.
 * Where the system allows it, the program runs in a new network namespace, so nothing leaves the machine.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { grok } from '../src/specs/grok.ts';
import { conform, exec } from './run.ts';

interface Entry { path: string; scope: string; sizeBytes: number }

function offline(): string[] {
  if (process.platform !== 'linux') return [];
  try {
    execFileSync('unshare', ['-rn', 'true'], { stdio: 'ignore' });
    return ['unshare', '-rn'];
  } catch {
    console.error('warning: cannot cut the network (unshare is not available); the scratch folder holds no secrets either way');
    return [];
  }
}
const wrap = offline();

await conform({
  spec: grok,
  parallel: 4,
  installed: 'grok',
  version: async (program) => (await exec(program, ['--version'])).stdout.trim(),
  async actual({ repo, home, cwd, env }, program) {
    // The harness may write only a marker for the repository; the real tool asks git, so make it a real one.
    if (existsSync(join(repo, '.git'))) {
      rmSync(join(repo, '.git'), { recursive: true, force: true });
      await exec('git', ['init', '-q'], { cwd: repo });
    }
    const [command, ...args] = [...wrap, program, 'inspect', '--json'];
    const { stdout } = await exec(command!, args, { cwd, env: { ...env, GROK_HOME: env.GROK_HOME ?? join(home, '.grok') }, maxBuffer: 1 << 26, timeout: 60_000 });
    const { projectInstructions } = JSON.parse(stdout) as { projectInstructions: Entry[] };
    return projectInstructions.map((e) => `${e.path} ${e.sizeBytes}`).join('\n');
  },
  expected(loaded) {
    return loaded.map((l) => `${l.path} ${Buffer.byteLength(l.text)}`).join('\n');
  },
});
