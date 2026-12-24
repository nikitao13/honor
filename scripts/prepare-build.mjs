// Builds dist/ from the prepare script. It is not committed, so an install from git, such as by pre-commit, has to build it.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const hasEsbuild = () => existsSync('node_modules/esbuild');

// `npm install -g <git url>` prepares its clone with the same global setting, which leaves out the clone's own packages.
if (!hasEsbuild() && process.env.npm_config_global === 'true' && process.env.npm_execpath) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^npm_config_(global|location|prefix)$/i.test(name)));
  execFileSync(process.execPath, [process.env.npm_execpath, 'ci', '--include=dev', '--ignore-scripts', '--no-audit', '--no-fund'], { env, stdio: 'inherit' });
}
// Without dev dependencies, as after `npm ci --omit=dev`, there is nothing to build with.
if (hasEsbuild()) await import('./build.mjs');
