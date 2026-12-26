import type { CompiledContext, Environment, Fact, Scenario, ToolSpec, Trace } from '../core/types.ts';
import type { FileIndex, Shared } from '../core/file-index.ts';

export type Severity = 'error' | 'warning' | 'info';

/** Every rule with its usual severity. HN305 and HN306 apply to tools whose rules need a switch, such as Grok Build. */
export const RULES = {
  HN101: { name: 'truncated', severity: 'error' },
  HN102: { name: 'over-budget', severity: 'error' },
  HN103: { name: 'near-cap', severity: 'warning' },
  HN104: { name: 'may-be-cut', severity: 'warning' },
  HN201: { name: 'broken-import', severity: 'error' },
  HN202: { name: 'import-too-deep', severity: 'error' },
  HN203: { name: 'import-cycle', severity: 'info' },
  HN204: { name: 'import-needs-approval', severity: 'info' },
  HN205: { name: 'import-not-expanded', severity: 'info' },
  HN301: { name: 'dead-glob', severity: 'warning' },
  HN302: { name: 'bad-frontmatter', severity: 'warning' },
  HN303: { name: 'unknown-key', severity: 'warning' },
  HN304: { name: 'bad-glob', severity: 'warning' },
  HN305: { name: 'rule-never-applies', severity: 'warning' },
  HN306: { name: 'globs-ignored', severity: 'info' },
  HN401: { name: 'blank-shadow', severity: 'error' },
  HN402: { name: 'separate-files', severity: 'info' },
  HN403: { name: 'broken-symlink', severity: 'error' },
  HN404: { name: 'local-shadow', severity: 'warning' },
  HN405: { name: 'unreadable-file', severity: 'error' },
  HN406: { name: 'never-loaded', severity: 'warning' },
  HN501: { name: 'large-file', severity: 'info' },
  HN502: { name: 'launch-path-only', severity: 'info' },
  HN601: { name: 'html-comment-mismatch', severity: 'warning' },
  HN602: { name: 'remote-instruction-url', severity: 'warning' },
  HN603: { name: 'invisible-unicode', severity: 'warning' },
  HN901: { name: 'unreadable-config', severity: 'warning' },
  HN902: { name: 'version-drift', severity: 'info' },
} as const satisfies Record<string, { name: string; severity: Severity }>;

export type RuleId = keyof typeof RULES;

/** What a rule reports, for one tool started in one folder. */
export interface Finding {
  rule: RuleId;
  /** Null when it is about the repo and not about a tool. */
  tool: string | null;
  path: string;
  line: number | null;
  /** Findings of one rule with the same key and the same text are one finding. Default: path and line. */
  key?: string;
  /** Relative to the root; '.' when it does not depend on where the tool is started. */
  launchDir: string;
  /** What the finding rests on. Without any, it cannot be an error. */
  facts: Fact[];
  /** Default: the severity of the rule. */
  severity?: Severity;
  /** Instructions are lost, so `--fail-on-dropped` counts it whatever its severity. */
  loss?: true;
  message: string;
  /** Shown in brackets after the launch directories. */
  detail?: string;
  next: string;
}

export interface Diagnostic {
  rule: RuleId;
  name: string;
  severity: Severity;
  /** Why an error became a warning: an assumption id, 'docs', or 'no evidence'. */
  cappedBy?: string;
  assumptions: string[];
  loss: boolean;
  tools: string[];
  path: string;
  line: number | null;
  /** Only when it does not occur at the repo root. */
  launchDirs?: string[];
  message: string;
  next: string;
}

/** One tool started in one folder. */
export interface Run { spec: ToolSpec; scenario: Scenario; launchDir: string; result: CompiledContext; trace: Trace }

export interface Repo {
  /** With a filesystem that remembers what it read. */
  env: Environment;
  root: string;
  scope: Scenario['scope'];
  specs: ToolSpec[];
  /** Without folders that a tool leaves out. */
  index: FileIndex;
  /** For more calls of `compile`. */
  shared: Shared;
  runs: Run[];
}

export type RuleSet = (repo: Repo) => Finding[];
