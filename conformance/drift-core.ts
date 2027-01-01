/** Reads a conformance run and compares two of them. No file or network access, so tests can use it. */

export type Status = 'same' | 'skipped' | 'DIFFERS' | 'FAILED';
export interface Run {
  /** Version the program reported. */
  version: string;
  results: Map<string, Status>;
}

const LINE = /^(same|skipped|DIFFERS|FAILED)\s+(.*)$/;

/** Reads the output of `npm run conformance:<tool>`. Detail lines under DIFFERS and FAILED are indented and ignored. */
export function parseRun(output: string): Run {
  const lines = output.split(/\r?\n/);
  const first = /^(.*?); spec verified against /.exec(lines[0] ?? '');
  if (!first) throw new Error(`not a conformance run; first line was ${JSON.stringify(lines[0] ?? '')}`);
  const results = new Map<string, Status>();
  const body = lines.slice(1);
  const end = body.findIndex((l) => /^\d+ same, \d+ different or failed, \d+ skipped/.test(l));
  if (end < 0) throw new Error('the run did not finish: no summary line');
  // A DIFFERS or FAILED result spans several lines, and its fixture name is the last of them.
  let block: string[] = [];
  const flush = () => {
    const [head, ...rest] = block;
    if (head === undefined) return;
    const m = LINE.exec(head)!;
    const status = m[1] as Status;
    const name = status === 'same' || status === 'skipped' ? m[2]! : (rest.at(-1) ?? '').trim();
    if (name === '') throw new Error(`no fixture name after ${JSON.stringify(head)}`);
    results.set(name, status);
  };
  for (const line of body.slice(0, end)) {
    if (LINE.test(line)) {
      flush();
      block = [line];
    } else if (block.length > 0) block.push(line);
  }
  flush();
  return { version: first[1]!, results };
}

/** Fixtures that do not match honor in this run. */
export const failing = (run: Run): string[] => [...run.results]
  .filter(([, status]) => status === 'DIFFERS' || status === 'FAILED').map(([name]) => name).sort();

/** A fixture can fail once for reasons unrelated to the tool, such as a slow runner, so a failure takes the outcome of a second run. */
export function settle(first: Run, second: Run): Run {
  const failed = new Set(failing(first));
  return { version: first.version, results: new Map([...first.results].map(([name, status]) => [name, (failed.has(name) && second.results.get(name)) || status])) };
}

/** Commit of each app build honor was verified against; a download address needs it. */
export const CURSOR_BUILDS: Record<string, string> = { '3.36.4': '5bc9968f8fd296fb222e9752a5194c9ae05aa76c' };

/**
 * Where the body of the class that collects rule files starts in the app's bundle, or null. The class is found by the
 * name it logs under, which minifying keeps. Its constructor is not looked at: 3.37 added a parameter there.
 */
export function loaderBody(source: string): number | null {
  const named = source.indexOf('.withName("LocalCursorRulesService.load")');
  if (named < 0) return null;
  const before = [...source.slice(0, named).matchAll(/\bclass(?: [\w$]+)?(?: extends [^{}]+)?\{/g)].at(-1);
  return before ? before.index + before[0].length : null;
}

export const cursorDeb = (version: string, commit: string): string =>
  `https://downloads.cursor.com/production/${commit}/linux/x64/deb/amd64/deb/cursor_${version}_amd64.deb`;

/** Reads the address that the request for the newest build redirects to. */
export function cursorBuild(url: string): { version: string; url: string } {
  const [, commit, version] = /\/production\/([0-9a-f]{40})\/.*\/cursor_(\d+\.\d+\.\d+)_amd64\.deb$/.exec(url) ?? [];
  if (!commit || !version || cursorDeb(version, commit) !== url) throw new Error(`not a build of the app: ${JSON.stringify(url)}`);
  return { version, url };
}

/** SHA-256 of the Linux package of each `agy` release honor was verified against, as listed on its GitHub release. */
export const AGY_PACKAGES: Record<string, string> = { '1.6.4': '67034c90fbd89a50bf474a1031c2aef8a4af9233ee9bab085a103636cd417ff0' };

const AGY = 'https://github.com/google-antigravity/antigravity-cli/releases';
export const agyLatest = `${AGY}/latest`;
export const agyPackage = (version: string): string => `${AGY}/download/${version}/agy_cli_linux_x64.tar.gz`;

/** Reads the address that the request for the newest release redirects to. */
export function agyVersion(url: string): string {
  const version = /\/releases\/tag\/(\d+\.\d+\.\d+)$/.exec(url)?.[1];
  if (!version || url !== `${AGY}/tag/${version}`) throw new Error(`not a release of agy: ${JSON.stringify(url)}`);
  return version;
}

const APP = 'https://storage.googleapis.com/antigravity-public/antigravity-hub';

export interface AppBuild { version: string; url: string; algorithm: 'sha256' | 'sha512'; sum: string }

/** The build of the Antigravity desktop app that honor was compared with. `agy` has versions of its own. */
export const ANTIGRAVITY_APP: AppBuild = {
  version: '2.43.1', url: `${APP}/2.43.1-4643048328658944/linux-x64/Antigravity.AppImage`,
  algorithm: 'sha256', sum: '333392e102840b9956d0264de0c2c1ccb9c2a37f3033d36e00c5dc45d40e67e1',
};

/** Where the app itself looks for updates. */
export const antigravityFeed = 'https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/latest-x64-linux.yml';

/** Reads the newest build of the app from its update feed. */
export function antigravityApp(feed: string): AppBuild {
  const field = (name: string): string => new RegExp(`^[ -]*${name}: (\\S+)$`, 'm').exec(feed)?.[1] ?? '';
  const [version, url, sum] = [field('version'), field('url'), field('sha512')];
  const build = /^\d+\.\d+\.\d+$/.test(version) && url.startsWith(`${APP}/${version}-`) && /^\d+\/linux-x64\/Antigravity\.AppImage$/.test(url.slice(APP.length + version.length + 2));
  if (!build || !/^[A-Za-z0-9+/]{86}==$/.test(sum)) throw new Error(`not a build of the Antigravity app: ${JSON.stringify(feed.slice(0, 300))}`);
  return { version, url, algorithm: 'sha512', sum };
}

export interface Drift {
  /** Fixtures whose outcome changed from the pinned version to the other one. */
  changed: { name: string; was: Status | 'missing'; now: Status | 'missing' }[];
  /** Fixtures that differ from honor on both versions, such as ones that depend on this system. */
  shared: string[];
}

export function compareRuns(pinned: Run, other: Run): Drift {
  const names = new Set([...pinned.results.keys(), ...other.results.keys()]);
  const drift: Drift = { changed: [], shared: [] };
  for (const name of [...names].sort()) {
    const was = pinned.results.get(name) ?? 'missing';
    const now = other.results.get(name) ?? 'missing';
    if (was === now) {
      if (was === 'DIFFERS' || was === 'FAILED') drift.shared.push(name);
    } else drift.changed.push({ name, was, now });
  }
  return drift;
}

export interface VerifiedRecord {
  tool: string;
  name: string;
  verifiedVersion: string;
  checkedVersion: string;
  date: string;
  os: string;
  fixtures: { total: number; same: number; sharedDiff: number; changed: number };
  status: 'ok' | 'drift';
  quirks: { name: string; was: Status | 'missing'; now: Status | 'missing' }[];
}

export interface VerifiedFile {
  schema: 1;
  updated: string;
  tools: Record<string, VerifiedRecord>;
}

export function buildVerifiedRecord(input: {
  tool: string; name: string; verifiedVersion: string; checkedVersion: string; date: string; os: string;
  before: Run; after: Run; drift: Drift;
}): VerifiedRecord {
  const { after, drift } = input;
  return {
    tool: input.tool, name: input.name, verifiedVersion: input.verifiedVersion, checkedVersion: input.checkedVersion,
    date: input.date, os: input.os,
    fixtures: {
      total: after.results.size,
      same: [...after.results.values()].filter((s) => s === 'same').length,
      sharedDiff: drift.shared.length,
      changed: drift.changed.length,
    },
    status: drift.changed.length > 0 ? 'drift' : 'ok',
    quirks: drift.changed.map((c) => ({ name: c.name, was: c.was, now: c.now })),
  };
}

export function mergeVerified(existing: VerifiedFile | null, record: VerifiedRecord): VerifiedFile {
  return { schema: 1, updated: record.date, tools: { ...existing?.tools, [record.tool]: record } };
}