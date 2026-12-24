/**
 * Installs the version of a tool that honor was verified against and the latest release, runs the same
 * conformance suite on both and fails when a fixture comes out differently. Run it as
 * `node conformance/drift.ts <claude|codex|opencode|pi> [--latest <version or tag>]`.
 *
 * The tools are installed from npm into scratch folders; their model calls go to a mock on this machine,
 * so no account or key is needed. honor itself reads nothing but the fixtures it writes.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { specs } from '../src/specs/index.ts';
import { buildVerifiedRecord, compareRuns, mergeVerified, parseRun, type Run, type VerifiedFile } from './drift-core.ts';
import { npm } from './npm.ts';

/** npm package and program of each tool. Pi is not run as a program, only its loader is. */
const PACKAGES: Record<string, { name: string; bin: string | null }> = {
  claude: { name: '@anthropic-ai/claude-code', bin: 'claude' },
  codex: { name: '@openai/codex', bin: 'codex' },
  opencode: { name: '@opencode/cli', bin: 'opencode' },
  pi: { name: '@earendil-works/pi-coding-agent', bin: null },
};

const { values, positionals } = parseArgs({ allowPositionals: true, options: { latest: { type: 'string' }, out: { type: 'string' } } });
const id = positionals[0] ?? '';
const pkg = PACKAGES[id];
if (!pkg || positionals.length !== 1) {
  console.error('usage: node conformance/drift.ts <claude|codex|opencode|pi> [--latest <version or tag>] [--out <verified.json>]');
  process.exit(64);
}
const spec = specs.find((s) => s.id === id)!;
const pinned = spec.verified.version;

// A version or an npm tag. Anything else could name a path outside the scratch folder or an option for npm.
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
if (values.latest !== undefined && !NAME.test(values.latest)) {
  console.error(`--latest must be a version or an npm tag, not ${JSON.stringify(values.latest)}`);
  process.exit(64);
}

const scratch = mkdtempSync(join(tmpdir(), `honor-drift-${id}-`));
const home = join(scratch, 'home');
mkdirSync(home);

/** Installs one version and returns what the suite needs to run it. */
function install(version: string): { args: string[]; env: Record<string, string> } {
  // Pi's suite looks in the folder where Pi keeps its own releases, below the home folder.
  const prefix = pkg!.bin === null ? join(home, '.pi/agent/install/releases', version) : join(scratch, version);
  mkdirSync(prefix, { recursive: true });
  npm(['install', '--prefix', prefix, '--no-audit', '--no-fund', `${pkg!.name}@${version}`], 'inherit');
  return pkg!.bin === null
    ? { args: [], env: { HOME: home, USERPROFILE: home, PI_VERSION: version } }
    : { args: ['--program', join(prefix, 'node_modules/.bin', pkg!.bin)], env: {} };
}

type Installed = ReturnType<typeof install>;

function run(version: string, { args, env }: Installed): Run {
  const done = spawnSync(process.execPath, [`conformance/${id}.ts`, ...args], {
    encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...env },
  });
  process.stderr.write(done.stderr);
  const run = parseRun(done.stdout);
  console.log(`${spec.name} ${version}: reports ${run.version}; ${count(run)} same of ${run.results.size}`);
  return run;
}

const count = (r: Run) => [...r.results.values()].filter((s) => s === 'same').length;

const note = (text: string) => {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
};

try {
  const latest = values.latest ?? npm(['view', pkg.name, 'version']).trim();
  const before = run(pinned, install(pinned));
  let after = before;
  let drift = compareRuns(before, before);
  if (latest !== pinned) {
    const program = install(latest);
    after = run(latest, program);
    drift = compareRuns(before, after);
    if (drift.changed.length > 0) {
      // A fixture can fail once for reasons unrelated to the release, such as a slow runner. Only a repeat counts.
      console.log(`Running ${latest} again to see whether the ${drift.changed.length} change(s) repeat.`);
      const again = compareRuns(before, run(latest, program));
      const repeated = new Set(again.changed.map((c) => c.name));
      drift.changed = drift.changed.filter((c) => repeated.has(c.name));
    }
  }

  if (values.out !== undefined) {
    let existing: VerifiedFile | null = null;
    try { existing = JSON.parse(readFileSync(values.out, 'utf8')) as VerifiedFile; } catch { /* new file */ }
    const record = buildVerifiedRecord({ tool: id, name: spec.name, verifiedVersion: pinned, checkedVersion: latest, date: new Date().toISOString().slice(0, 10), os: process.platform, before, after, drift });
    writeFileSync(values.out, `${JSON.stringify(mergeVerified(existing, record), null, 2)}\n`);
  }

  note(`### ${spec.name}: verified ${pinned}, checked ${latest}`);
  if (drift.shared.length > 0) {
    // They differ on the verified version too, so they say nothing about this release. Listed only when something else failed.
    note(`${drift.shared.length} fixture(s) differ from honor on both versions and are not counted.`);
    if (drift.changed.length > 0) for (const name of drift.shared) note(`- ${name}`);
  }
  if (drift.changed.length > 0) {
    for (const c of drift.changed.slice(0, 10)) console.log(`::error title=${spec.name} ${latest} loads files differently::${c.name}: ${c.was} on ${pinned}, ${c.now} on ${latest}`);
    if (drift.changed.length > 10) console.log(`::error title=${spec.name} ${latest} loads files differently::${drift.changed.length - 10} more fixtures changed; see the job summary`);
    note(`**${spec.name} ${latest} behaves differently from ${pinned} on ${drift.changed.length} fixture(s):**`);
    for (const c of drift.changed) note(`- ${c.name}: ${c.was} on ${pinned}, ${c.now} on ${latest}`);
    note(`Compare the real tool's changelog, update \`src/specs/${id}.ts\` and the README table, then run \`npm run conformance:${id}\` on the system the README names.`);
    process.exitCode = 1;
  } else {
    note(latest === pinned ? `No newer release; results unchanged.` : `Same result on ${latest} as on ${pinned}. When convenient, move \`verified\` forward.`);
  }
} catch (error) {
  console.log(`::error title=${spec.name} drift check could not run::${String((error as Error).message).split('\n')[0]}`);
  console.error(error);
  process.exitCode = 2;
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5 });
}
