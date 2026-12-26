import type { Config } from './config.ts';
import type { Shared } from './file-index.ts';
import type { Cleaned } from './text.ts';
import type { ContextUnit, Environment, FactId, Reason, ReasonCode, Scenario, Scope, Size, Slot, ToolSpec, Trace } from './types.ts';

/** What every step of one compile needs to know. */
export interface Work {
  env: Environment;
  spec: ToolSpec;
  scenario: Scenario;
  config: Config;
  /** Files outside the repo count. */
  all: boolean;
  /** Null when home files do not count. */
  home: string | null;
  configDir: string | null;
  /** The default config folder, when the user moved it and nothing in it may load. */
  unusedDir: string | null;
  within(dir: string | null, path: string): boolean;
  display(path: string): string;
  realPath(path: string): string;
  /** Where a linked file, or one in a linked folder, really is. */
  follow(path: string): string;
  /** The same for two paths that the tool takes for one file. */
  identity(path: string): string;
  trace: Trace | undefined;
  shared: Shared | undefined;
}

export type Params = Reason['params'];

export interface Found {
  path: string;
  /** Null when the file is missing or cannot be read. */
  bytes: Uint8Array | null;
  cleaned: Cleaned;
  blank: boolean;
  oversize: boolean;
  /** Null when the file does not depend on what is being read. */
  patterns: string[] | null;
  /** Set when the slot has a gate or a trigger and the file is not switched on: nothing adds it unless a pattern matches. */
  hold?: 'agent-decides' | 'manual-only' | 'never-attached' | 'no-trigger';
}
export interface Picked {
  winner: Found | null;
  others: { file: Found; code: ReasonCode; params?: Params; fact?: FactId }[];
  /** Paths with nothing there that would have come before the winner. */
  absent: string[];
}

/** How and why a file reaches the model in this scenario. */
export interface Arrival {
  scope: Scope;
  status: 'LOADED' | 'CONDITIONAL';
  when: 'start' | 'on-read';
  code: ReasonCode;
  params: Params;
  facts: FactId[];
  /** Folder that patterns of the file, and of what it imports, start from. */
  base?: string;
}

/** Whether a file without instructions stays out. */
export const leftOutAsBlank = (slot: Slot, file: Found): boolean =>
  file.blank && (slot.loadsBlank === 'spaces' ? file.cleaned.text === '' : !slot.loadsBlank);

export const NOTHING: Cleaned = { text: '', removed: [], removedBytes: [], blank: true };
export const sizeOf = (bytes: number): Size => ({ bytes, estTokens: Math.ceil(bytes / 4) });

/** Files that wait for a matching file to be read, with the folder their patterns start from. */
export type Waiting = { slot: Slot; file: Found; scope: Scope; base: string; importedFrom?: ContextUnit['importedFrom'] };
