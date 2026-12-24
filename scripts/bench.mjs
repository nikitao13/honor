// Times `honor` on a generated repo with 10,000 files. Fails when it takes a second or more, or three on
// shared CI machines, whose disks are slow and uneven. That still catches work that grows faster than the repo.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

const FILES = 10_000;
const NESTED = 20;
const LIMIT_MS = process.env.CI ? 3000 : 1000;
const RUNS = 5;

const honor = resolve('dist/honor.mjs');
const root = mkdtempSync(join(tmpdir(), 'honor-bench-'));
const put = (path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};

try {
  put('.git/HEAD', 'ref: refs/heads/main\n');
  put('CLAUDE.md', '@AGENTS.md\n');
  put('AGENTS.md', 'Root instructions.\n');
  // Searched from every launch folder, so it has to be walked once and remembered.
  put('opencode.json', '{"instructions":["**/*.md"]}');
  for (let i = 0; i < NESTED; i++) put(`pkg${i}/AGENTS.md`, `Instructions for package ${i}.\n`);
  // A pattern that matches nothing has to be compared with every file.
  for (let i = 0; i < 10; i++) put(`.claude/rules/rule${i}.md`, `---\npaths: "none${i}/**/*.{ts,tsx}"\n---\nRule.\n`);
  const own = 4 + NESTED + 10;
  for (let i = 0; i < FILES - own; i++) put(`pkg${i % 100}/src/d${i % 10}/file${i}.ts`, '');

  const times = [];
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    const { status, stderr, stdout } = spawnSync(process.execPath, [honor, '--json'], { cwd: root, encoding: 'utf8' });
    times.push(performance.now() - start);
    // One for each pattern that matches nothing, and one for each AGENTS.md that Claude Code never loads.
    const { summary, launchDirs } = JSON.parse(stdout);
    if (status !== 0 || summary.warnings !== 10 + NESTED || launchDirs.length !== NESTED + 1) throw new Error(`unexpected result: exit ${status} ${stderr} ${JSON.stringify(summary)}`);
  }
  // The middle run: one slow start on a shared machine says nothing about honor.
  const middle = times.sort((a, b) => a - b)[Math.floor(RUNS / 2)];
  console.log(`check on ${FILES} files, ${NESTED + 1} launch folders: ${Math.round(middle)} ms (limit ${LIMIT_MS} ms; all runs: ${times.map(Math.round).join(', ')})`);
  if (middle >= LIMIT_MS) process.exitCode = 1;
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 5 });
}
