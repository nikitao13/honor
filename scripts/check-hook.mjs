// Installs the last commit from git as pre-commit does for a node hook, and runs the command that the hook names.
import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

const [hook] = parse(readFileSync('.pre-commit-hooks.yaml', 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'honor-hook-'));
const prefix = join(work, 'env');
const app = join(work, 'app');
mkdirSync(prefix);
mkdirSync(app);
// npm is a script on Windows, so it needs a shell. Every argument below is fixed or quoted.
const run = (command, cwd) => execSync(command, { cwd, encoding: 'utf8', stdio: 'pipe', env: { ...process.env, npm_config_prefix: prefix } });
const status = (command) => {
  try {
    run(command, app);
    return 0;
  } catch (error) {
    return error.status;
  }
};

try {
  run(`npm install --install-links -g "git+file://${process.cwd()}"`, work);
  const [name, ...flags] = hook.entry.split(' ');
  const command = [`"${join(prefix, process.platform === 'win32' ? '' : 'bin', name)}"`, ...flags].join(' ');
  writeFileSync(join(app, 'AGENTS.md'), 'Instructions.\n');
  const clean = status(command);
  writeFileSync(join(app, 'CLAUDE.md'), '@none.md\n');
  const broken = status(command);
  if (clean !== 0 || broken !== 1) throw new Error(`expected exit codes 0 and 1, got ${clean} and ${broken}`);
  console.log('the pre-commit hook installs from git and runs');
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
