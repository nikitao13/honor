/**
 * Installs the version of a tool that honor was verified against and the latest release, runs the same
 * conformance suite on both and fails when a fixture differs from honor on the verified version or comes
 * out differently on the latest. Run it as
 * `node conformance/drift.ts <antigravity|antigravity-app|claude|codex|grok-build|opencode|pi> [--latest <version or tag> | --verified-only]`.
 *
 * The tools are installed from npm into scratch folders, and the Grok Build app (formerly Cursor) is unpacked there
 * from its Linux package, as are agy from its GitHub release and the Antigravity app; model calls go to a mock on this machine, so no account or key is needed. honor
 * itself reads nothing but the fixtures it writes.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { specs } from '../src/specs/index.ts';
import {
  AGY_PACKAGES, agyLatest, agyPackage, agyVersion, ANTIGRAVITY_APP, antigravityApp, antigravityFeed, buildVerifiedRecord, compareRuns, CURSOR_BUILDS, cursorBuild, cursorDeb, failing, mergeVerified, parseRun, settle,
  type AppBuild, type Run, type VerifiedFile,
} from './drift-core.ts';
import { npm } from './npm.ts';

/** What the suite needs to run one installed version. */
type Installed = { args: string[]; env: Record<string, string>; offline?: true };

interface Source {
  latest(wanted: string | undefined): Promise<string>;
  install(version: string): Promise<Installed>;
}

/** A tool from npm. Without `bin` it is not run as a program, only its loader is. */
function fromNpm(name: string, bin: string | null): Source {
  return {
    latest: async (wanted) => wanted ?? npm(['view', name, 'version']).trim(),
    install: async (version) => {
      // Pi's suite looks in the folder where Pi keeps its own releases, below the home folder.
      const prefix = bin === null ? join(home, '.pi/agent/install/releases', version) : join(scratch, version);
      mkdirSync(prefix, { recursive: true });
      npm(['install', '--prefix', prefix, '--no-audit', '--no-fund', `${name}@${version}`], 'inherit');
      if (bin === null) return { args: [], env: { HOME: home, USERPROFILE: home, PI_VERSION: version } };
      // On Windows the links in .bin are scripts, which the suite cannot start.
      const program = process.platform === 'win32' ? join(prefix, 'node_modules', name, 'bin', `${bin}.exe`) : join(prefix, 'node_modules/.bin', bin);
      return { args: ['--program', program], env: {} };
    },
  };
}

/** The app, from the public Linux package its download page offers. It is unpacked, not installed. */
function fromGrokBuild(): Source {
  const addresses = new Map(Object.entries(CURSOR_BUILDS).map(([version, commit]) => [version, cursorDeb(version, commit)]));
  return {
    // `wanted` is a release line such as 3.36; the download service knows no tags and no exact versions.
    latest: async (wanted) => {
      const response = await fetch(`https://api2.cursor.sh/updates/download/golden/linux-x64-deb/cursor/${wanted ?? 'latest'}`, { redirect: 'manual' });
      const build = cursorBuild(response.headers.get('location') ?? '');
      addresses.set(build.version, build.url);
      return build.version;
    },
    install: async (version) => {
      if (process.platform !== 'linux') throw new Error('the app package can only be unpacked on Linux; run `npm run conformance:grok-build` against an installed app');
      const url = addresses.get(version);
      if (!url) throw new Error(`no build known for ${version}; add its commit to CURSOR_BUILDS in conformance/drift-core.ts`);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      const deb = join(scratch, `${version}.deb`);
      writeFileSync(deb, Buffer.from(await response.arrayBuffer()));
      execFileSync('dpkg-deb', ['--extract', deb, join(scratch, version)], { stdio: 'inherit' });
      rmSync(deb);
      return { args: [], env: { GROK_BUILD_APP: join(scratch, version, 'usr/share/cursor/resources/app') } };
    },
  };
}

/** The program, from the packages on its GitHub releases. */
function fromAgy(): Source {
  return {
    latest: async (wanted) => wanted ?? agyVersion((await fetch(agyLatest, { redirect: 'manual' })).headers.get('location') ?? ''),
    install: async (version) => {
      if (process.platform !== 'linux') throw new Error('the package is for Linux; run `npm run conformance:antigravity` against an installed agy');
      const url = agyPackage(version);
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const known = AGY_PACKAGES[version];
      const sum = createHash('sha256').update(bytes).digest('hex');
      if (version === pinned && sum !== known) throw new Error(`${url} has the checksum ${sum}, not ${known ?? 'one listed in AGY_PACKAGES in conformance/drift-core.ts'}`);
      const folder = join(scratch, version);
      mkdirSync(folder);
      writeFileSync(join(scratch, `${version}.tar.gz`), bytes);
      execFileSync('tar', ['-xzf', join(scratch, `${version}.tar.gz`), '-C', folder], { stdio: 'inherit' });
      return { args: ['--program', join(folder, 'antigravity')], env: {} };
    },
  };
}

/** The desktop app, from the address its own updater uses. Only its engine is run, and only without a network. */
function fromAntigravityApp(): Source {
  const builds = new Map<string, AppBuild>([[ANTIGRAVITY_APP.version, ANTIGRAVITY_APP]]);
  return {
    latest: async (wanted) => {
      if (wanted !== undefined) throw new Error('the app offers only its newest version; leave out --latest');
      const build = antigravityApp(await (await fetch(antigravityFeed)).text());
      if (build.version !== ANTIGRAVITY_APP.version) builds.set(build.version, build);
      return build.version;
    },
    install: async (version) => {
      if (process.platform !== 'linux') throw new Error('the engine of the app is only run on Linux, where it can be cut off from the network');
      const { url, algorithm, sum } = builds.get(version)!;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url} answered ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      const actual = createHash(algorithm).update(bytes).digest(algorithm === 'sha256' ? 'hex' : 'base64');
      if (actual !== sum) throw new Error(`${url} has the checksum ${actual}, not ${sum}`);
      const folder = join(scratch, version);
      mkdirSync(folder);
      const image = join(folder, 'Antigravity.AppImage');
      writeFileSync(image, bytes, { mode: 0o755 });
      execFileSync(image, ['--appimage-extract'], { cwd: folder, stdio: ['ignore', 'ignore', 'inherit'] });
      rmSync(image);
      const bin = join(folder, 'squashfs-root/resources/bin');
      const engine = readdirSync(bin).find((name) => name.startsWith('language_server'));
      if (!engine) throw new Error(`no engine in ${bin}`);
      return { args: ['--program', join(bin, engine)], env: { ANTIGRAVITY_APP_VERSION: version }, offline: true };
    },
  };
}

/** Runs a command as this user in a network of its own, which has nothing but this machine in it. */
const OFFLINE = 'user=$1 group=$2; shift 2; ip link set lo up && exec setpriv --reuid "$user" --regid "$group" --clear-groups "$@"';
const offline = (command: string[], env: Record<string, string>): string[] => [
  'sudo', '--non-interactive', 'unshare', '--net', 'sh', '-c', OFFLINE, 'sh', String(process.getuid!()), String(process.getgid!()),
  // sudo passes on no variables of its own accord.
  'env', '-i', ...Object.entries({ PATH: process.env.PATH, ...env }).map(([key, value]) => `${key}=${value}`), ...command,
];

const SOURCES: Record<string, Source> = {
  antigravity: fromAgy(),
  'antigravity-app': fromAntigravityApp(),
  claude: fromNpm('@anthropic-ai/claude-code', 'claude'),
  codex: fromNpm('@openai/codex', 'codex'),
  'grok-build': fromGrokBuild(),
  opencode: fromNpm('@opencode/cli', 'opencode'),
  pi: fromNpm('@earendil-works/pi-coding-agent', null),
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { latest: { type: 'string' }, 'verified-only': { type: 'boolean' }, out: { type: 'string' } },
});
const id = positionals[0] ?? '';
const source = SOURCES[id];
if (!source || positionals.length !== 1 || (values['verified-only'] && values.latest !== undefined)) {
  console.error(`usage: node conformance/drift.ts <${Object.keys(SOURCES).join('|')}> [--latest <version or tag> | --verified-only] [--out <verified.json>]`);
  process.exit(64);
}
const isApp = id === 'antigravity-app';
const spec = specs.find((s) => s.id === (isApp ? 'antigravity' : id))!;
const toolName = isApp ? 'Antigravity app' : spec.name;
const pinned = isApp ? ANTIGRAVITY_APP.version : spec.verified.version;

// A version or an npm tag. Anything else could name a path outside the scratch folder or an option for npm.
const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;
if (values.latest !== undefined && !NAME.test(values.latest)) {
  console.error(`--latest must be a version or an npm tag, not ${JSON.stringify(values.latest)}`);
  process.exit(64);
}

const scratch = mkdtempSync(join(tmpdir(), `honor-drift-${id}-`));
const home = join(scratch, 'home');
mkdirSync(home);

/** The full output of each run, kept to show why a fixture differs. */
const outputs = new Map<Run, string>();

function run(version: string, { args, env, offline: cutOff }: Installed): Run {
  const own = [process.execPath, `conformance/${id}.ts`, ...args];
  const [command, ...rest] = cutOff ? offline(own, env) : own;
  const done = spawnSync(command!, rest, {
    encoding: 'utf8', maxBuffer: 1 << 26, env: { ...process.env, ...env },
  });
  if (done.error) throw done.error;
  process.stderr.write(done.stderr);
  const run = parseRun(done.stdout);
  outputs.set(run, done.stdout);
  console.log(`${toolName} ${version}: reports ${run.version}; ${count(run)} same of ${run.results.size}`);
  return run;
}

const count = (r: Run) => [...r.results.values()].filter((s) => s === 'same').length;

const note = (text: string) => {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
};

try {
  const latest = values['verified-only'] ? pinned : await source.latest(values.latest);
  const verified = await source.install(pinned);
  let before = run(pinned, verified);
  if (failing(before).length > 0) {
    console.log(outputs.get(before));
    console.log(`Running ${pinned} again to see whether the ${failing(before).length} difference(s) repeat.`);
    before = settle(before, run(pinned, verified));
  }
  const unmatched = failing(before);
  let after = before;
  let drift = compareRuns(before, before);
  if (latest !== pinned) {
    const program = await source.install(latest);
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
    const record = buildVerifiedRecord({ tool: id, name: toolName, verifiedVersion: pinned, checkedVersion: latest, date: new Date().toISOString().slice(0, 10), os: process.platform, before, after, drift });
    writeFileSync(values.out, `${JSON.stringify(mergeVerified(existing, record), null, 2)}\n`);
  }

  note(`### ${toolName}: verified ${pinned}, checked ${latest}`);
  if (unmatched.length > 0) {
    for (const name of unmatched.slice(0, 10)) console.log(`::error title=honor differs from ${toolName} ${pinned}::${name}`);
    if (unmatched.length > 10) console.log(`::error title=honor differs from ${toolName} ${pinned}::${unmatched.length - 10} more fixtures differ; see the job summary`);
    note(`**honor differs from ${toolName} ${pinned}, the verified version, on ${unmatched.length} fixture(s):**`);
    for (const name of unmatched) note(`- ${name}`);
    note(`Correct \`src/specs/${spec.id}.ts\`, then run \`npm run conformance:${id}\`.`);
    process.exitCode = 1;
  }
  if (drift.changed.length > 0) {
    for (const c of drift.changed.slice(0, 10)) console.log(`::error title=${toolName} ${latest} loads files differently::${c.name}: ${c.was} on ${pinned}, ${c.now} on ${latest}`);
    if (drift.changed.length > 10) console.log(`::error title=${toolName} ${latest} loads files differently::${drift.changed.length - 10} more fixtures changed; see the job summary`);
    note(`**${toolName} ${latest} behaves differently from ${pinned} on ${drift.changed.length} fixture(s):**`);
    for (const c of drift.changed) note(`- ${c.name}: ${c.was} on ${pinned}, ${c.now} on ${latest}`);
    note(`Compare the real tool's changelog, update \`src/specs/${spec.id}.ts\` and the README table, then run \`npm run conformance:${id}\` on the system the README names.`);
    process.exitCode = 1;
  } else if (latest !== pinned) {
    note(`Same result on ${latest} as on ${pinned}.${unmatched.length === 0 ? ' When convenient, move `verified` forward.' : ''}`);
  } else if (unmatched.length === 0) {
    note(values['verified-only'] ? `honor matches ${pinned}.` : `No newer release; honor matches ${pinned}.`);
  }
} catch (error) {
  console.log(`::error title=${toolName} drift check could not run::${String((error as Error).message).split('\n')[0]}`);
  console.error(error);
  process.exitCode = 2;
} finally {
  rmSync(scratch, { recursive: true, force: true, maxRetries: 5 });
}
