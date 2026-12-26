export type FactId = string;

export interface Fact {
  claim: string;
  evidence: 'observed' | 'source' | 'docs' | 'assumed';
  /** URL, or the name of the fixture that demonstrates it. */
  ref: string;
  /** Id explained in ASSUMPTIONS.md. Required when evidence is 'assumed'. */
  assumption?: string;
}

export type SettingValue = number | string | string[];

/** A value the user can change in a tool config file. */
export interface Setting<T extends SettingValue> {
  /** Top-level key, or the path to a nested one. */
  config: string | string[];
  /** An earlier name of `config`. It counts only when no file sets the current one. */
  olderConfig?: string[];
  default: T;
  /** Ignore values that come from files inside the project. */
  userOnly?: true;
  /** Combine lists from every config file instead of taking the last one. */
  union?: true;
}

/** Text removed before a file reaches the model. */
export interface Cleaning {
  bom?: true;
  /** 'own-lines': both markers stand alone on their line, and blank lines may come first. */
  frontmatter?: true | 'own-lines';
  /** Block-level HTML comments. Comments inside a paragraph or code stay. */
  htmlComments?: true;
  /** Whitespace at both ends. 'at-start': only in files present when the session starts. */
  trim?: 'always' | 'at-start';
}

/** An env var name, or a precedence chain where the first defined var wins (like `??`). */
export type EnvSwitch = string | string[];

export interface Slot {
  id: string;
  /** Default: 'user' for user slots, 'project' otherwise. Local files are skipped in repo scope. */
  scope?: 'local';
  /** Candidate paths relative to the directory, best first. The first usable one wins. */
  names: string[];
  /** Instead of `names`: every file with this ending below a folder, in path order. */
  folder?: {
    path: string;
    ending: string;
    /** The tool takes files in the order the disk lists them, which differs between disks. */
    diskOrder?: boolean;
    /** Folders inside it are not searched. */
    flat?: true;
    /** Names that another slot takes. */
    except?: string[];
  };
  /** Config key holding more names, tried after `names`. */
  extraNames?: Setting<string[]>;
  /** What makes a candidate win. With 'exists', a blank or unreadable file still beats its siblings. */
  accept: 'exists' | 'readable' | 'non-blank';
  /** A blank winner is still sent to the model, as an empty entry. 'spaces': only when it holds some white space. */
  loadsBlank?: true | 'spaces';
  clean?: Cleaning;
  /** One unreadable file loses every file in this slot. */
  readErrorDropsAll?: { fact: FactId };
  /**
   * Frontmatter key with patterns. A file that has it loads only when a matching file is read.
   * What it imports does not wait.
   */
  patterns?: {
    key: string;
    base: 'slot-folder' | 'launch-dir';
    /** Keys that other tools use for the same purpose. This tool ignores them. */
    lookalikes: string[];
    /** A pattern without a slash matches only files directly in the base folder. By default it matches at any depth, as in .gitignore. */
    anchored?: true;
    fact: FactId;
    caseFact: FactId;
    /**
     * Frontmatter flag that makes the file load at the start whatever its patterns say. Without it, a file with
     * patterns waits for a match, one with a description is left to the model, and any other is never added.
     */
    gate?: { key: string; descriptionKey: string; fact: FactId };
  };
  /**
   * Frontmatter key whose value says when the file loads. A file with any other value, or without the key, never loads.
   * Neither does one where a key in `textOnly` holds a list or a map.
   */
  trigger?: {
    key: string;
    values: Record<string, 'always' | 'agent-decides' | 'manual-only' | 'never-attached'>;
    descriptionKey: string;
    textOnly: string[];
    /** Keys that other tools use for the same purpose. This tool ignores them. */
    lookalikes: string[];
    facts: { load: FactId; neverAttached: FactId };
  };
  /** For `ToolSpec.block`: comes before all files without this, in the order of the slots. */
  leads?: true;
  /** For `ToolSpec.block`: of several links to one file, the one in this slot counts. */
  claimsFirst?: true;
  /**
   * The tool reads this file for the sake of another tool. Notes about what stays text in it are left out of a
   * check that covers other tools too, since they would only repeat what that tool's owner already sees.
   */
  foreign?: true;
  /** Read in the repo root and in no other folder. */
  rootOnly?: true;
  /** A file with the text of one that already loads from its own folder or one above is left out. Counts between all slots that have this. */
  sameText?: { fact: FactId };
  /** Each file is cut on its own at this many bytes of text. */
  cutAt?: { max: number; fact: FactId };
  imports?: true;
  /**
   * A link that leaves the launch directory waits for approval. One that has patterns, or that is found when a file is
   * read, never loads.
   */
  linkedOutside?: { approval: FactId; never: FactId };
  /** A link that leaves the repo never loads. Without a repo, one that leaves the launch directory. */
  insideRepo?: FactId;
  /** What each value of `ToolSpec.mode` does to this slot. Default: 'on'. 'on-read': nothing loads at the start. */
  modes?: Record<string, 'on' | 'off' | 'fallback' | 'on-read'>;
  /** For 'fallback': the slot loads only if none of these has content on the walk. */
  fallbackFor?: { slots: string[]; fact: FactId };
  /** In a worktree nested inside its main checkout: which of the main checkout's files to leave out. */
  mainCheckout?: { skip: 'all' | 'same-name'; fact: FactId };
  /** Of the files that load on read, these come after all others. */
  lastOnRead?: true;
  /** Environment variables that turn off this entire slot when set to '1' or 'true'. */
  disabledByEnv?: { vars: EnvSwitch[]; fact: FactId };
  /** Environment variables that turn off specific candidate names in this slot. */
  disableNamesByEnv?: { vars: EnvSwitch[]; names: string[]; fact: FactId };
  fact: FactId;
}

/** One budget shared by all files in the slots. */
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
  format: 'toml' | 'json';
  /** Relative to `at`, or absolute for 'system'. `%NAME%` expands an environment variable. */
  path: string | string[] | Record<Platform, string>;
  /** 'walk': from project root to launch dir; 'ancestors': all ancestors to launch dir. */
  at: 'system' | 'config-dir' | 'walk' | 'ancestors' | 'launch-dir';
  /** Applies only when the project is trusted. */
  needsTrust?: true;
  /** Private to the user although it is inside the project. Skipped in repo scope. */
  local?: true;
  /** Skipped when any of these environment variables is set to '1' or 'true'. */
  disabledByEnv?: EnvSwitch[];
}

export interface ToolSpec {
  id: string;
  name: string;
  /** Names the tool wherever space is short, such as in tables. */
  short: string;
  /** The name it had before, which `honor --list` adds for people who know it by that one. */
  formerly?: string;
  verified: { version: string; date: string };
  facts: Record<FactId, Fact>;
  /**
   * `env`: the variable that moves the folder, for tools that have one.
   * `desktopApp`: an app that runs the same tool but may not see a variable set in a terminal.
   * `unusedDefault`: when the folder is moved, the walk skips everything in the default one.
   */
  configDir: { env?: string; xdgSubdir?: string; default: string; desktopApp?: string; unusedDefault?: { skip: 'all'; fact: FactId } };
  user: Slot[];
  walk: {
    /** Without a marker only the launch directory is searched. */
    stop:
      | { at: 'marker'; markers: Setting<string[]> | string[]; homeIfInside?: true }
      | { at: 'filesystem-root'; inclusive: boolean };
    order: 'root-first' | 'nearest-first';
    /** Which copy counts when links lead to the same file twice. Default: the first in load order. */
    keepsDuplicate?: 'nearest';
    fact: FactId;
  };
  slots: Slot[];
  belowLaunchDir:
    | { mode: 'never'; fact: FactId }
    /** Files load when the agent reads something in or below their directory. */
    | {
      mode: 'on-read';
      slotOrder?: string[];
      ignore?: string[];
      /** The tool searches for the names here, so a spelling that only a disk ignoring case would open is not found. */
      exactNames?: { fact: FactId };
      fact: FactId;
    };
  /** Selects between behaviours the tool offers. */
  mode?: { setting: Setting<string>; /** Any other value counts as the default. */ values: string[]; fact: FactId };
  imports?: {
    maxHops: number;
    /** Files with another ending are skipped. No ending is allowed. */
    endings: string[];
    /** An import that leaves the launch directory waits for approval, except from user files. */
    outsideNeedsApproval: true;
    facts: { load: FactId; tooDeep: FactId; missing: FactId; fileType: FactId; approval: FactId };
  };
  /**
   * For a tool that puts every file into one block of text: what a file refers to as `@[label](path)` is pasted into it,
   * one level deep, each result is cut on its own, and when the block is too large, whole files are replaced by their path.
   * Files are sorted by the depth of their absolute path, then by the path.
   */
  block?: {
    paste: {
      /** How a pasted file is read. */
      slot: Slot;
      facts: { load: FactId; tooDeep: FactId; missing: FactId; outside: FactId };
    };
    /** Bytes for each file with what is pasted into it, cut after a whole line. In `note`, % is the number of bytes lost. */
    cutAt: { max: number; note: string; fact: FactId };
    /** In tokens. Files get their share in turn, those of the project first and the smallest first. One that does not fit is skipped. */
    budget: { id: string; max: number; bytesPerToken: number; fact: FactId };
    /** The order of the files. */
    fact: FactId;
  };
  /** Additional files or globs named in config, loaded after the project walk. */
  listedFiles?: {
    setting: Setting<string[]>;
    /** When project discovery is disabled, resolve relative entries against configDir. */
    fallbackToConfigDir?: true;
    /** Resolve matched paths through symlinks before reading and deduplicating. */
    resolveRealPath?: true;
    /** Environment variables that disable project-relative resolution. */
    projectDisabledByEnv?: EnvSwitch[];
    clean?: Cleaning;
    /** Systems on which the tool matches the globs without regard to case. */
    globIgnoresCaseOn?: Environment['platform'][];
    facts: { load: FactId; glob: FactId; missing: FactId; remoteUrl: FactId };
  };
  /** Patterns for absolute paths that must not load. */
  excludes?: { setting: Setting<string[]>; fact: FactId };
  /** Whether links to one file count as the same file. */
  sameFile: 'path' | 'real-path';
  sameFileFact?: FactId;
  /** What happens to an instruction file that is a link to nothing. */
  brokenLinkFact: FactId;
  limits: Limit[];
  /** Files above this size are skipped whole. */
  maxFileBytes?: { max: number; fact: FactId };
  /** Files that load on read are cut at a size that depends on the model. */
  onReadLimit?: { min: number; max: number; fact: FactId };
  /** Lowest precedence first. */
  configFiles: ConfigFile[];
  trust?: { table: string; key: string; trusted: string; untrusted: string; fact: FactId };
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
  | 'user-file' | 'on-walk' | 'on-read' | 'glob-match' | 'imported' | 'config-listed' | 'cut' | 'cut-on-read'
  | 'needs-launch-dir' | 'needs-target' | 'agent-decides' | 'manual-only' | 'needs-approval' | 'remote-url'
  | 'overridden' | 'blank' | 'not-on-launch-path' | 'untrusted' | 'disabled' | 'other-file-present' | 'glob-no-match'
  | 'gitignored' | 'excluded' | 'already-loaded' | 'same-text' | 'main-checkout' | 'file-type'
  | 'no-trigger' | 'never-attached' | 'path-only' | 'outside-repo'
  | 'blank-shadow' | 'over-budget' | 'oversize' | 'unreadable' | 'sibling-unreadable' | 'missing' | 'too-deep' | 'linked-outside';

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
  unit: 'bytes' | 'chars';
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
  /** When it reaches the model. Null when it does not in this scenario. */
  when: 'start' | 'on-read' | null;
  order: number | null;
  reason: Reason;
  file: Size;
  loaded: Size;
  segments: Segment[];
  truncation?: TruncationInfo;
  importedFrom?: { path: string; line: number; hop: number };
  /** Something that may still go wrong but depends on facts honor cannot see. */
  caveat?: { code: 'may-be-cut'; params: Record<string, number>; facts: FactId[] };
}

/** What compile saw on the way, for checks that need more than the result. */
export interface Trace {
  /** Files that nest too deeply for honor to parse, so it took them for plain text. */
  tooDeep: string[];
  /** Imports that lead to a file, whether or not it loads. */
  imports: { from: string; to: string; line: number }[];
  /** Config that was ignored. `note` is the same text as in `CompiledContext.notes`. */
  config: { path: string; problem: string; note: string; effect?: string }[];
  /** Files in the order they use up a shared budget. `kept` is 0 when nothing was left for the file. */
  spent: { limit: string; path: string; bytes: number; kept: number }[];
  /** Absolute paths that were tried, found empty, and would have loaded. */
  absent: string[];
  /** Entries of `listedFiles`: every pattern, and each plain path that leads nowhere. */
  listed: { entry: string; config: string; fromUser: boolean; path: string | null; found: boolean; facts: FactId[] }[];
}

export interface CompiledContext {
  tool: { id: string; name: string; verifiedVersion: string };
  scenario: { launchDir: string; target: string | null; scope: 'repo' | 'all' };
  units: ContextUnit[];
  budgets: { id: string; unit: 'bytes' | 'tokens'; max: number; used: number }[];
  /** `onRead` is what reading the target adds. `conditional` is what other scenarios could add. */
  totals: { always: Size; onRead: Size; conditional: Size };
  notes: string[];
  notInspectable: string[];
  assumptions: string[];
}
