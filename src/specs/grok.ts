import type { Cleaning, Fact, Slot, ToolSpec } from '../core/types.ts';

/** The public source of the `grok` terminal program, at the commit its SOURCE_REV file names. */
const REV = '559751fdcec02d413e4c57c8832ab275e4f44980';
const SRC = `https://github.com/xai-org/grok-build/blob/${REV}/crates/codegen`;
const COMPAT = `${SRC}/xai-grok-config/src/compat.rs`;

/** In the order the program looks for them in each folder. */
const NAMES = ['Agents.md', 'Claude.md', 'CLAUDE.md', 'CLAUDE.local.md', 'AGENT.md', 'AGENTS.md'];
const PROJECT_NAMES = [...NAMES, '.claude/CLAUDE.md', '.claude/CLAUDE.local.md'];

const read = { accept: 'readable', loadsBlank: true } as const;
const named: Cleaning = {};
const rule: Cleaning = { frontmatter: true };
// Only the tool's own folder is checked for scoping keys: it also reads the folders of Claude Code and Cursor,
// where a `paths:` or `globs:` line is meant for them, and a repo for those tools would be warned about a tool it does not use.
const ruleFolder = (path: string, id: string, fact: string, own = false): Slot => ({
  ...read, id, names: [], folder: { path, ending: '.md', flat: true, caseless: true }, clean: rule, fact,
  ...(own ? { unscoped: { keys: ['globs', 'paths', 'applyTo', 'alwaysApply'], fact: 'rules' } } : {}),
});

const facts: Record<string, Fact> = {
  walk: {
    claim: 'Files load from the root of the git repo down to the launch directory. Outside a git repo only the launch directory is read.',
    evidence: 'observed',
    ref: 'walk goes from the repo root to the launch directory',
  },
  names: {
    claim: 'Every one of AGENTS.md, Agents.md, AGENT.md, CLAUDE.md, Claude.md, CLAUDE.local.md and .claude/CLAUDE.md that exists in a folder loads, not only the first.',
    evidence: 'observed',
    ref: 'every name in a folder loads',
  },
  rules: {
    claim: 'Every .md file directly in .grok/rules, .claude/rules and .cursor/rules loads, in file name order, with its frontmatter removed. Other files and folders below are not read at the start.',
    evidence: 'observed',
    ref: 'rules folders',
  },
  'no-nested': {
    claim: 'Files below the launch directory are never added; the model is told to look for them and may read them itself.',
    evidence: 'observed',
    ref: 'files below the launch directory are not added',
  },
  gitignore: {
    claim: 'A file that the repo root .gitignore or the global one (~/.gitignore) matches is skipped. Nested .gitignore files do not count.',
    evidence: 'observed',
    ref: 'gitignored files are skipped',
  },
  home: {
    claim: 'The agent folder ($GROK_HOME or ~/.grok), then ~/.claude, then ~/.cursor load before project files, each with the same names and a rules folder.',
    evidence: 'observed',
    ref: 'user files load before project files',
  },
  'same-file': { claim: 'A file reached twice loads once, from the first place that finds it.', evidence: 'observed', ref: 'a file reached twice loads once' },
  'broken-link': { claim: 'A link to a file that does not exist is skipped.', evidence: 'observed', ref: 'a link to nothing is skipped' },
};

export const grok: ToolSpec = {
  id: 'grok',
  name: 'Grok Build CLI',
  short: 'Grok CLI',
  verified: { version: '1.0.45', date: '2026-12-24' },
  facts,
  configDir: { env: 'GROK_HOME', default: '~/.grok' },
  user: [
    ...PROJECT_NAMES.map((name, i): Slot => ({ ...read, id: `user-name-${i}`, names: [name], clean: named, fact: 'home' })),
    ruleFolder('rules', 'user-rules', 'home'),
    ...['.claude', '.cursor'].flatMap((dir) => [
      ...NAMES.map((name, i): Slot => ({ ...read, id: `${dir.slice(1)}-name-${i}`, names: [`~/${dir}/${name}`], clean: named, fact: 'home' })),
      ruleFolder(`~/${dir}/rules`, `${dir.slice(1)}-rules`, 'home'),
    ]),
  ],
  walk: { stop: { at: 'marker', markers: ['.git'] }, order: 'root-first', fact: 'walk' },
  slots: [
    ...PROJECT_NAMES.map((name, i): Slot => ({ ...read, id: `name-${i}`, ...(/claude/i.test(name) && { foreign: true as const }), ...(name.includes('.local.') && { scope: 'local' as const }), names: [name], clean: named, fact: 'names' })),
    ruleFolder('.grok/rules', 'grok-rules', 'rules', true),
    ruleFolder('.claude/rules', 'claude-rules', 'rules'),
    ruleFolder('.cursor/rules', 'cursor-rules', 'rules'),
  ],
  belowLaunchDir: { mode: 'never', fact: 'no-nested' },
  gitignore: { fact: 'gitignore' },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  configFiles: [],
  notInspectable: [
    `rules in .cursor/rules that load when the model reads a file: .mdc files, subfolders and globs; they depend on a setting and honor does not model them (${SRC}/xai-grok-tools/src/implementations/cursor_rules_on_read.rs)`,
    `switches that turn a vendor off (${COMPAT}), settings pushed from the server, and [paths] extra_rule_dirs in the config`,
    'projects the program does not trust yet, whose files it drops, and a home folder that is itself a git repo',
    'the global ignore file named in git config as core.excludesFile; honor reads ~/.gitignore only',
  ],
};
