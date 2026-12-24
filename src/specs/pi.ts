import type { Slot, ToolSpec } from '../core/types.ts';

const SOURCE = 'https://github.com/earendil-works/pi/blob/v1.11.0/packages/coding-agent/src/core/resource-loader.ts';

const contextFile: Omit<Slot, 'id' | 'fact'> = {
  names: ['AGENTS.override.md', 'AGENTS.md', 'AGENTS.MD', 'CLAUDE.md', 'CLAUDE.MD'],
  accept: 'readable',
  loadsBlank: true,
  clean: { bom: true },
};

export const pi: ToolSpec = {
  id: 'pi',
  name: 'Pi',
  short: 'Pi',
  verified: { version: '1.11.0', date: '2026-12-24' },
  facts: {
    'user-file': {
      claim: 'One file loads from the agent folder, chosen from the same names as in a project.',
      evidence: 'observed',
      ref: 'user folder uses the same names',
    },
    walk: {
      claim: 'Files load from the filesystem root down to the launch directory. A git repo does not stop the walk.',
      evidence: 'observed',
      ref: 'walk goes past the git root',
    },
    'per-dir': {
      claim: 'One file per directory: the first candidate that can be read, even when it is blank.',
      evidence: 'observed',
      ref: 'blank override loads and loses the real file',
    },
    'no-nested': { claim: 'Files below the launch directory are never loaded.', evidence: 'observed', ref: 'walk goes past the git root' },
    'same-file': { claim: 'A file reached twice through links loads once, nearest to the launch directory.', evidence: 'source', ref: SOURCE },
    worktree: {
      claim: "In a worktree inside its main checkout, the main checkout's file of the same name is left out.",
      evidence: 'observed',
      ref: 'nested worktree hides the same file in the main checkout',
    },
    'broken-link': {
      claim: 'A link to a file that does not exist is skipped without a message, and the next candidate is tried.',
      evidence: 'observed',
      ref: 'links to nothing are skipped',
    },
  },
  configDir: { env: 'PI_CODING_AGENT_DIR', default: '~/.pi/agent' },
  user: [{ ...contextFile, id: 'user', fact: 'user-file' }],
  walk: { stop: { at: 'filesystem-root', inclusive: true }, order: 'root-first', keepsDuplicate: 'nearest', fact: 'walk' },
  slots: [{ ...contextFile, id: 'project', mainCheckout: { skip: 'same-name', fact: 'worktree' }, fact: 'per-dir' }],
  belowLaunchDir: { mode: 'never', fact: 'no-nested' },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  configFiles: [],
  notInspectable: ['.pi/SYSTEM.md and .pi/APPEND_SYSTEM.md, which load only once Pi trusts the project'],
};
