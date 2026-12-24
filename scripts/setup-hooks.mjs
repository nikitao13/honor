// Points git at the shared hooks in .githooks. Runs from `npm install` (the prepare script) so nobody
// has to remember it. It does nothing outside a git checkout, such as in a packed copy.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.githooks') && existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  } catch {
    // git is missing or the config is locked: the hook is a convenience, so never fail an install over it.
  }
}
