// Packs honor as npm would publish it, installs that file in an empty folder and runs it with npx.
import { execSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'honor-pack-'));
// npm and npx are scripts on Windows, so they need a shell. Every argument below is fixed or quoted.
const run = (command, cwd) => execSync(command, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const same = (what, actual, expected) => {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${what}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
};

try {
  for (const kind of ['dependencies', 'optionalDependencies', 'peerDependencies']) same(kind, Object.keys(pkg[kind] ?? {}), []);
  same('install scripts', Object.keys(pkg.scripts).filter((s) => /^(pre|post)?(install|pack|publish)|^prepare./.test(s)), []);

  const packed = JSON.parse(run(`npm pack --json --pack-destination "${work}"`));
  const [{ filename, files, size }] = Array.isArray(packed) ? packed : Object.values(packed);
  const paths = files.map((f) => f.path).sort();
  same('files in the package', paths, ['LICENSE', 'README.md', 'dist/THIRD_PARTY_LICENSES.txt', 'dist/honor.mjs', 'dist/terminal.mjs', 'package.json']);

  const app = join(work, 'app');
  mkdirSync(app);
  writeFileSync(join(app, 'package.json'), '{"name":"app","private":true}\n');
  run(`npm install --no-audit --no-fund --offline "${join(work, filename)}"`, app);
  same('version', run('npx --no-install honor --version', app).trim(), pkg.version);

  writeFileSync(join(app, 'AGENTS.md'), 'Instructions.\n');
  const cleanOut = run('npx --no-install honor --check --ascii', app);
  if (!cleanOut.includes('+ No problems  -  All 5 tools load the same instructions')) {
    throw new Error(`check on a clean folder: unexpected output:\n${cleanOut}`);
  }

  writeFileSync(join(app, 'CLAUDE.md'), '@none.md\n');
  let code = 0;
  try {
    run('npx --no-install honor', app);
  } catch (error) {
    code = error.status;
  }
  same('exit code for an error', code, 1);
  console.log(`${filename}: ${paths.length} files, ${Math.round(size / 1024)} kB packed, no dependencies, runs with npx`);
} finally {
  rmSync(work, { recursive: true, force: true, maxRetries: 5 });
}
