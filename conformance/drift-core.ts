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