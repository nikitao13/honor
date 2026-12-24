import type { Cleaning, Slot, ToolSpec } from '../core/types.ts';

const clean: Cleaning = { bom: true, frontmatter: true, htmlComments: true, trim: 'at-start' };
const file = { accept: 'non-blank', clean, imports: true } as const;
const patterns = (base: 'slot-folder' | 'launch-dir') => ({
  key: 'paths', base, lookalikes: ['globs', 'glob', 'path', 'pattern', 'patterns', 'applyTo', 'alwaysApply'], fact: 'path-rules', caseFact: 'path-case',
}) satisfies Slot['patterns'];
const rules = { ...file, names: [] as string[] };

const MODES = { 'managed-only': 'on-read' } as const;
const mainCheckout = { skip: 'all', fact: 'worktree' } as const;
const agents: Omit<Slot, 'id' | 'names'> = {
  ...file,
  modes: { 'managed-only': 'off', 'claude-md': 'off', 'claude-md-or-agents-md': 'fallback' },
  fallbackFor: { slots: ['claude-md', 'dot-claude-md', 'local'], fact: 'agents-fallback' },
  mainCheckout,
  lastOnRead: true,
  fact: 'per-dir',
};

const TEXT_FILES = `md txt text json yaml yml toml xml csv html htm css scss sass less js ts tsx jsx mjs cjs mts cts py pyi pyw rb erb rake go rs
  java kt kts scala c cpp cc cxx h hpp hxx cs swift sh bash zsh fish ps1 bat cmd env ini cfg conf config properties sql graphql gql proto
  vue svelte astro ejs hbs pug jade php pl pm lua r dart ex exs erl hrl clj cljs cljc edn hs lhs elm ml mli f f90 f95 for cmake make
  makefile gradle sbt rst adoc asciidoc org tex latex lock log diff patch`.split(/\s+/);

export const claude: ToolSpec = {
  id: 'claude',
  name: 'Claude Code',
  short: 'Claude',
  verified: { version: '2.1.357', date: '2026-12-24' },
  facts: {
    'user-file': { claim: 'CLAUDE.md, then rules, load from the config folder before any project file.', evidence: 'observed', ref: 'load order' },
    'moved-config': {
      claim: 'When CLAUDE_CONFIG_DIR points elsewhere, nothing in ~/.claude loads, even for a repo below the home folder.',
      evidence: 'observed',
      ref: 'custom config folder and a repo under home',
    },
    walk: {
      claim: 'Every directory from the filesystem root, which is left out, down to the launch directory. A git repo does not stop the walk.',
      evidence: 'observed',
      ref: 'walk goes past the git root',
    },
    'per-dir': {
      claim: 'Every file with content loads, in a fixed order within each directory. Frontmatter and block comments are removed.',
      evidence: 'observed',
      ref: 'load order',
    },
    'rule-order': {
      claim: 'Files in a rules folder load in the order the disk lists them, so the order between them is not predictable. honor shows them sorted by name and says so.',
      evidence: 'observed',
      ref: 'rule order follows the disk listing',
    },
    'agents-mode': {
      claim: 'The instructionFiles setting chooses which files load. managed-only stops what loads at the start; files below the launch directory and rules with paths still load on read.',
      evidence: 'observed',
      ref: 'mode: managed only, reading a file',
    },
    'linked-rule': {
      claim: 'A rule that links to a file outside the launch directory needs approval once per project.',
      evidence: 'observed',
      ref: 'a rule linked from outside needs approval',
    },
    'linked-rule-never': {
      claim: 'Such a rule never loads, even after approval, if it has paths or is below the launch directory.',
      evidence: 'observed',
      ref: 'a rule linked from outside with paths never loads',
    },
    'agents-fallback': {
      claim: 'By default AGENTS.md loads only if no CLAUDE.md, .claude/CLAUDE.md or CLAUDE.local.md with content applies. The user file does not count.',
      evidence: 'observed',
      ref: 'a local file switches AGENTS.md off',
    },
    'on-read': {
      claim: 'Files below the launch directory load when a file in or below their directory is read.',
      evidence: 'observed',
      ref: 'reading a file loads nested files and matching rules',
    },
    'path-rules': {
      claim: 'A rule with paths loads when a matching file is read. Patterns follow gitignore rules.',
      evidence: 'observed',
      ref: 'rule patterns',
    },
    'path-case': {
      claim: 'Patterns in paths ignore upper and lower case.',
      evidence: 'observed',
      ref: 'path patterns ignore case',
    },
    import: { claim: 'An imported file loads as a separate entry straight after the file that names it. In a linked file, paths start from the folder the link leads to.', evidence: 'observed', ref: 'import syntax' },
    'import-depth': { claim: 'Imports are followed for four hops.', evidence: 'observed', ref: 'import depth' },
    'import-missing': { claim: 'An import of a missing file is skipped without a message.', evidence: 'observed', ref: 'import syntax' },
    'import-type': { claim: 'Only known text files are imported.', evidence: 'observed', ref: 'imports by file type' },
    'import-approval': {
      claim: 'Importing a file from outside the launch directory needs approval once per project.',
      evidence: 'observed',
      ref: 'import outside the launch directory needs approval',
    },
    excludes: { claim: 'Files matching claudeMdExcludes do not load. A linked rule can be matched by the link or by the file it leads to.', evidence: 'observed', ref: 'excluded files' },
    'same-file': { claim: 'A file reached twice loads once, in the first position.', evidence: 'observed', ref: 'linked duplicate loads once' },
    worktree: {
      claim: "In a worktree inside its main checkout, the main checkout's shared files are skipped. CLAUDE.local.md still loads.",
      evidence: 'observed',
      ref: 'nested worktree skips the main checkout',
    },
    oversize: { claim: 'Files over 4 MiB are skipped.', evidence: 'observed', ref: 'over 4 MiB is skipped' },
    'on-read-cut': {
      claim: 'A file that loads on read is cut after 40,000 to 200,000 characters, depending on the model.',
      evidence: 'assumed',
      ref: 'large nested file is cut',
      assumption: 'A-CC-4',
    },
    'broken-link': {
      claim: 'A link to a file that does not exist is skipped without a message, and the next candidate is tried.',
      evidence: 'observed',
      ref: 'links to nothing are skipped',
    },
  },
  configDir: {
    env: 'CLAUDE_CONFIG_DIR', default: '~/.claude', desktopApp: 'Claude Desktop', unusedDefault: { skip: 'all', fact: 'moved-config' },
  },
  user: [
    { ...file, id: 'user', names: ['CLAUDE.md'], modes: MODES, fact: 'user-file' },
    { ...rules, id: 'user-rules', folder: { path: 'rules', ending: '.md', diskOrder: true }, patterns: patterns('launch-dir'), modes: MODES, fact: 'rule-order' },
  ],
  walk: { stop: { at: 'filesystem-root', inclusive: false }, order: 'root-first', fact: 'walk' },
  slots: [
    { ...file, id: 'claude-md', names: ['CLAUDE.md'], modes: MODES, mainCheckout, fact: 'per-dir' },
    { ...file, id: 'dot-claude-md', names: ['.claude/CLAUDE.md'], modes: MODES, mainCheckout, fact: 'per-dir' },
    {
      ...rules, id: 'rules', folder: { path: '.claude/rules', ending: '.md', diskOrder: true }, patterns: patterns('slot-folder'),
      modes: MODES, mainCheckout, linkedOutside: { approval: 'linked-rule', never: 'linked-rule-never' }, fact: 'rule-order',
    },
    { ...file, id: 'local', scope: 'local', names: ['CLAUDE.local.md'], modes: MODES, fact: 'per-dir' },
    { ...agents, id: 'agents-md', names: ['AGENTS.md'] },
    { ...agents, id: 'dot-agents-md', names: ['.claude/AGENTS.md'] },
  ],
  belowLaunchDir: {
    mode: 'on-read',
    slotOrder: ['claude-md', 'dot-claude-md', 'local', 'rules', 'agents-md', 'dot-agents-md'],
    ignore: ['.claude/worktrees'],
    fact: 'on-read',
  },
  mode: {
    setting: {
      config: ['pluginConfigs', 'cc-plugin-agents-md@builtin', 'options', 'instructionFiles'],
      olderConfig: ['pluginConfigs', 'agents-md@builtin', 'options', 'instructionFiles'],
      default: 'claude-md-or-agents-md',
      userOnly: true,
    },
    values: ['claude-md-or-agents-md', 'claude-md-and-agents-md', 'claude-md', 'managed-only'],
    fact: 'agents-mode',
  },
  imports: {
    maxHops: 4,
    endings: TEXT_FILES,
    outsideNeedsApproval: true,
    facts: { load: 'import', tooDeep: 'import-depth', missing: 'import-missing', fileType: 'import-type', approval: 'import-approval' },
  },
  excludes: { setting: { config: 'claudeMdExcludes', default: [], union: true }, fact: 'excludes' },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  maxFileBytes: { max: 4_194_304, fact: 'oversize' },
  onReadLimit: { min: 40_000, max: 200_000, fact: 'on-read-cut' },
  configFiles: [
    { at: 'config-dir', format: 'json', path: 'settings.json' },
    { at: 'launch-dir', format: 'json', path: '.claude/settings.json' },
    { at: 'launch-dir', format: 'json', path: '.claude/settings.local.json', local: true },
    {
      at: 'system',
      format: 'json',
      path: {
        win32: 'C:/Program Files/ClaudeCode/managed-settings.json',
        darwin: '/Library/Application Support/ClaudeCode/managed-settings.json',
        linux: '/etc/claude-code/managed-settings.json',
      },
    },
  ],
  notInspectable: ['auto memory, files from --add-dir, and instructions set by an organisation'],
};
