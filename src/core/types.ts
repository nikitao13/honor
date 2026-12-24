export type FactId = string;

export interface Fact {
  claim: string;
  evidence: 'observed' | 'source' | 'docs' | 'assumed';
  /** URL, or the name of the fixture that demonstrates it. */
  ref: string;
  /** Id from docs/TOOL_SPECS.md. Required when evidence is 'assumed'. */
  assumption?: string;
}

/** A value the user can change in a tool config file. */
export interface Setting<T> {
  config: string;
  default: T;
  /** Ignore values that come from files inside the project. */
  userOnly?: true;
}

export interface Slot {
  id: string;
  /** Candidate file names, best first. */
  names: string[];
  /** Config key holding more names, tried after `names`. */
  extraNames?: Setting<string[]>;
  pick: 'first';
  /** What makes a candidate win. With 'exists', a blank file still beats its siblings. */
  accept: 'exists' | 'non-blank';
  /** Surrounding whitespace is removed before loading. */
  trim?: true;
  /** One unreadable file loses every file in this slot. */
  readErrorDropsAll?: { fact: FactId };
  fact: FactId;
}

export interface Limit {
  id: string;
  slots: string[];
  max: Setting<number>;
  /** Setting the limit to zero turns the slots off. */
  zeroDisables: true;
  over: 'cut-bytes';
  fact: FactId;
}

export type Platform = 'win32' | 'darwin' | 'linux';

export interface ConfigFile {
  /** Relative to `at`, or absolute for 'system'. `%NAME%` expands an environment variable. */
  path: string | Record<Platform, string>;
  at: 'system' | 'config-dir' | 'walk';
  needsTrust: boolean;
}

export interface ToolSpec {
  id: string;
  name: string;
  verified: { version: string; date: string };
  facts: Record<FactId, Fact>;
  configDir: { env: string; default: string };
  user: Slot[];
  walk: { markers: Setting<string[]>; ifMissing: 'launch-dir-only'; order: 'root-first'; fact: FactId };
  slots: Slot[];
  belowLaunchDir: { mode: 'never'; fact: FactId };
  limits: Limit[];
  /** Lowest precedence first. */
  configFiles: ConfigFile[];
  trust: { table: string; key: string; trusted: string; untrusted: string; fact: FactId };
  notInspectable: string[];
}

export interface ReadOnlyFs {
  /** Follows links. Null when nothing is there. */
  stat(path: string): 'file' | 'dir' | 'other' | null;
  readFile(path: string): Uint8Array;
  realpath(path: string): string;
  readdir(path: string): { name: string; kind: 'file' | 'dir' | 'link' | 'other' }[];
}

/** Paths use '/' on every platform. */
export interface Environment {
  fs: ReadOnlyFs;
  home: string | null;
  env: Readonly<Record<string, string | undefined>>;
  platform: Platform;
}

export interface Scenario {
  root: string;
  launchDir: string;
  target?: string;
  scope: 'repo' | 'all';
}

export type LoadStatus = 'LOADED' | 'CONDITIONAL' | 'DROPPED' | 'TRUNCATED';
export type Scope = 'user' | 'project' | 'local' | 'nested' | 'import';

export type ReasonCode =
  | 'user-file' | 'on-walk' | 'cut'
  | 'needs-launch-dir'
  | 'overridden' | 'blank' | 'not-on-launch-path' | 'untrusted' | 'disabled'
  | 'blank-shadow' | 'over-budget' | 'unreadable' | 'sibling-unreadable';

export interface Reason {
  code: ReasonCode;
  kind: 'loaded' | 'conditional' | 'by-design' | 'loss';
  params: Record<string, string | number>;
  facts: FactId[];
}

export interface Size { bytes: number; estTokens: number }

export interface Segment {
  /** UTF-8 byte offsets, end exclusive. */
  start: number;
  end: number;
  startLine: number;
  endLine: number;
  /** 'unloaded': the file is not in context for a reason other than a size limit. */
  fate: 'loaded' | 'cut' | 'stripped' | 'unloaded';
}

export interface TruncationInfo {
  limitId: string;
  unit: 'bytes';
  max: number;
  usedBefore: number;
  keptBytes: number;
  lostBytes: number;
  /** Line holding the first lost byte. */
  cutLine: number;
  totalLines: number;
  splitsCharacter: boolean;
}

export interface ContextUnit {
  id: string;
  path: string;
  outsideRepo: boolean;
  scope: Scope;
  status: LoadStatus;
  order: number | null;
  reason: Reason;
  file: Size;
  loaded: Size;
  segments: Segment[];
  truncation?: TruncationInfo;
}

export interface CompiledContext {
  tool: { id: string; name: string; verifiedVersion: string };
  scenario: { launchDir: string; target: string | null; scope: 'repo' | 'all' };
  units: ContextUnit[];
  budgets: { id: string; unit: 'bytes'; max: number; used: number }[];
  totals: { always: Size; conditional: Size };
  notes: string[];
  notInspectable: string[];
  assumptions: string[];
}
