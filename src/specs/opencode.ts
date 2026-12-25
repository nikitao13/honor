import type { EnvSwitch, Slot, ToolSpec } from '../core/types.ts';

const PLUGIN_SOURCE = 'https://github.com/anomalyco/opencode/blob/v2.6.7/packages/core/src/config/plugin/instruction.ts';

const DISABLE_CLAUDE: EnvSwitch[] = ['OPENCODE_DISABLE_CLAUDE_CODE', 'OPENCODE_DISABLE_CLAUDE_CODE_PROMPT'];
const DISABLE_PROJECT: EnvSwitch[] = [['OPENCODE_CONFIG_PROJECT_DISABLE', 'OPENCODE_DISABLE_PROJECT_CONFIG']];

const shared: Omit<Slot, 'id' | 'names' | 'fact'> = {
  accept: 'readable',
  loadsBlank: true,
  clean: { bom: true },
};

export const opencode: ToolSpec = {
  id: 'opencode',
  name: 'OpenCode',
  short: 'OpenCode',
  verified: { version: '2.6.7', date: '2026-12-24' },
  facts: {
    'user-file': {
      claim: 'One user file loads: the first usable of <config>/AGENTS.md, then ~/.claude/CLAUDE.md.',
      evidence: 'observed',
      ref: 'user file falls back to ~/.claude',
    },
    walk: {
      claim: 'From the launch directory upwards, nearest first: up to $HOME if inside it, else up to the .git or .hg root.',
      evidence: 'observed',
      ref: 'inside home the walk goes on to home',
    },
    'per-dir': {
      claim: 'One file per directory: AGENTS.md, else CLAUDE.md. Blank files load and block the fallback.',
      evidence: 'observed',
      ref: 'blank file loads and blocks the fallback',
    },
    'on-read': {
      claim: 'Reading a file below the launch directory loads the nearest files between the target and the launch directory.',
      evidence: 'observed',
      ref: 'reading a file loads nested files',
    },
    'disable-claude': {
      claim: 'OPENCODE_DISABLE_CLAUDE_CODE or OPENCODE_DISABLE_CLAUDE_CODE_PROMPT turns off every CLAUDE.md.',
      evidence: 'observed',
      ref: 'CLAUDE.md support switched off',
    },
    'disable-project': {
      claim: 'OPENCODE_DISABLE_PROJECT_CONFIG turns off project instruction discovery and project config files.',
      evidence: 'observed',
      ref: 'project files switched off',
    },
    oversize: {
      claim: 'Files over 524,288 bytes (512 KiB) are skipped silently and the next candidate name in that directory is tried.',
      evidence: 'observed',
      ref: 'oversize file falls through',
    },
    'same-file': {
      claim: 'A file already loaded is not repeated.',
      evidence: 'observed',
      ref: 'instructions list',
    },
    'instructions-list': {
      claim: 'Files listed in instructions across config layers load after project files.',
      evidence: 'observed',
      ref: 'instructions list',
    },
    'instructions-glob': {
      claim: 'instructions globs match the same files as the tool does for ordinary patterns. On Windows they ignore case. Negated groups such as !(a) are matched differently, and honor says so.',
      evidence: 'observed',
      ref: 'glob negated range',
    },
    'instructions-missing': {
      claim: 'A missing path listed in instructions is skipped silently.',
      evidence: 'observed',
      ref: 'instructions list',
    },
    'instructions-url': {
      claim: 'URLs in instructions are fetched by OpenCode; honor never fetches from the network.',
      evidence: 'source',
      ref: PLUGIN_SOURCE,
    },
    'broken-link': {
      claim: 'A link to a file that does not exist is skipped without a message, and the next candidate is tried.',
      evidence: 'observed',
      ref: 'links to nothing are skipped',
    },
  },
  configDir: { env: 'OPENCODE_CONFIG_DIR', xdgSubdir: 'opencode', default: '~/.config/opencode' },
  user: [{
    ...shared,
    id: 'user',
    names: ['AGENTS.md', '~/.claude/CLAUDE.md'],
    disableNamesByEnv: { vars: DISABLE_CLAUDE, names: ['~/.claude/CLAUDE.md'], fact: 'disable-claude' },
    fact: 'user-file',
  }],
  walk: {
    stop: { at: 'marker', markers: ['.git', '.hg'], homeIfInside: true },
    order: 'nearest-first',
    fact: 'walk',
  },
  slots: [{
    ...shared,
    id: 'project',
    names: ['AGENTS.md', 'CLAUDE.md'],
    disabledByEnv: { vars: DISABLE_PROJECT, fact: 'disable-project' },
    disableNamesByEnv: { vars: DISABLE_CLAUDE, names: ['CLAUDE.md'], fact: 'disable-claude' },
    fact: 'per-dir',
  }],
  belowLaunchDir: { mode: 'on-read', fact: 'on-read' },
  listedFiles: {
    setting: { config: 'instructions', default: [], union: true },
    fallbackToConfigDir: true,
    resolveRealPath: true,
    globIgnoresCaseOn: ['win32'],
    projectDisabledByEnv: DISABLE_PROJECT,
    clean: { bom: true },
    facts: {
      load: 'instructions-list',
      glob: 'instructions-glob',
      missing: 'instructions-missing',
      remoteUrl: 'instructions-url',
    },
  },
  sameFile: 'path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  maxFileBytes: { max: 524_288, fact: 'oversize' },
  configFiles: [
    { at: 'config-dir', format: 'json', path: ['opencode.json', 'opencode.jsonc'] },
    { at: 'ancestors', format: 'json', path: ['opencode.json', 'opencode.jsonc'], disabledByEnv: DISABLE_PROJECT },
    { at: 'ancestors', format: 'json', path: ['.opencode/opencode.json', '.opencode/opencode.jsonc'], disabledByEnv: DISABLE_PROJECT },
  ],
  notInspectable: ['managed config, OPENCODE_CONFIG, and OPENCODE_CONFIG_CONTENT'],
};
