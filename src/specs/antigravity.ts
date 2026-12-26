import type { Cleaning, Slot, ToolSpec } from '../core/types.ts';

const DOCS = 'https://antigravity.google/docs/rules';

/** Sent as it is on disk, frontmatter and byte order mark included. Only an empty file stays out. */
const markdown = { accept: 'readable', loadsBlank: 'spaces' } as const;
const ruleText: Cleaning = { bom: true, frontmatter: 'own-lines' };

const NAMES = ['GEMINI.md', 'AGENTS.md'];
const FOLDERS = ['.agents', '.agent', '_agents', '_agent'];

/** A file that needs no frontmatter to load. */
const plain = (path: string, fact: string): Slot => ({ ...markdown, id: path, names: [path], fact });
/** Any other file in a rules folder. Its trigger decides. */
const rules = (path: string): Slot => ({
  id: `${path}/*`,
  names: [],
  folder: { path, ending: '.md', flat: true, except: NAMES },
  ...markdown,
  clean: ruleText,
  claimsFirst: true,
  insideRepo: 'rules-inside',
  trigger: {
    key: 'trigger',
    values: { always_on: 'always', model_decision: 'agent-decides', manual: 'manual-only', glob: 'never-attached' },
    descriptionKey: 'description',
    textOnly: ['description', 'globs'],
    lookalikes: ['alwaysApply', 'paths', 'applyTo'],
    facts: { load: 'trigger', neverAttached: 'glob' },
  },
  fact: 'rules',
});
const rulesFolder = (path: string): Slot[] => [...NAMES.map((name) => ({ ...plain(`${path}/${name}`, 'rules-names'), claimsFirst: true as const, insideRepo: 'rules-inside' })), rules(path)];

/**
 * Covers the `agy` program and the Antigravity desktop app, which has an engine of its own. Facts marked `observed` were seen
 * in what both send to a mock model (conformance/antigravity.ts and antigravity-app.ts). Where they differ, this describes `agy`.
 */
export const antigravity: ToolSpec = {
  id: 'antigravity',
  name: 'Antigravity',
  short: 'Antigravity',
  verified: { version: '1.6.4', date: '2026-12-26' },
  facts: {
    walk: {
      claim: 'Files load from the repo root down to the launch directory. Without a repo only the launch directory counts.',
      evidence: 'observed',
      ref: 'both names load in every folder down to the launch directory',
    },
    'per-dir': {
      claim: 'AGENTS.md and GEMINI.md both load in every folder on the walk, and in .agents, .agent, _agents and _agent there. None replaces another.',
      evidence: 'observed',
      ref: 'four settings folders, sorted by depth and then by path',
    },
    'user-file': {
      claim: 'AGENTS.md and GEMINI.md in ~/.gemini and in ~/.gemini/config load before all other files.',
      evidence: 'observed',
      ref: 'home files come first',
    },
    'rules-inside': {
      claim: 'A file in a rules folder that links out of the repo never loads. An AGENTS.md or GEMINI.md elsewhere may be such a link, and so may rules in the home folder.',
      evidence: 'observed',
      ref: 'a rule that links out of the repo never loads, and AGENTS.md does',
    },
    'rules-names': {
      claim: 'AGENTS.md and GEMINI.md in a rules folder load without a trigger.',
      evidence: 'observed',
      ref: 'AGENTS.md in a rules folder needs no trigger',
    },
    rules: {
      claim: 'Other .md files directly in a rules folder load when their trigger is always_on.',
      evidence: 'observed',
      ref: 'each trigger does something else',
    },
    trigger: {
      claim:
        'A rule needs a trigger in its frontmatter: always_on, model_decision, manual or glob. Without one, with any other value, or when globs or '
        + 'description is a list, it is lost without a message.',
      evidence: 'observed',
      ref: 'frontmatter that loses the rule',
    },
    glob: {
      claim: `A rule with trigger: glob never loaded, not even after a matching file was read or edited, although ${DOCS} says that it does.`,
      evidence: 'observed',
      ref: 'agy 1.6.3 in print mode on Windows, 2026-12-26: read, write, edit and @-mention of a matching file. Read and @-mention again with 1.6.4. Read with the desktop app 2.43.1 on Linux',
    },
    order: {
      claim: 'Files are sorted by the depth of their absolute path, then by the path.',
      evidence: 'observed',
      ref: 'four settings folders, sorted by depth and then by path',
    },
    paste: {
      claim: '@[label](path) is replaced by the text of the file, without its frontmatter. A plain @path stays text.',
      evidence: 'observed',
      ref: 'an import with a label is pasted in, trimmed, at every place',
    },
    'paste-depth': { claim: 'An import inside an imported file stays text.', evidence: 'observed', ref: 'an import inside an import stays text' },
    'paste-missing': { claim: 'An import of a file that does not exist stays text.', evidence: 'observed', ref: 'imports that lead nowhere stay text' },
    'paste-outside': {
      claim: 'A file in the repo cannot import one outside it, or outside the launch directory when there is no repo.',
      evidence: 'observed',
      ref: 'imports that lead nowhere stay text',
    },
    'file-cap': {
      claim: 'Each file, with what it imports, is cut after the last whole line in 24,000 bytes.',
      evidence: 'observed',
      ref: 'a file is cut at the end of a line',
    },
    budget: {
      claim:
        'All files together get 20,000 tokens of three bytes each. Project files get their share first, then those from the home folder, '
        + 'each time the smallest first. A file that does not fit is replaced by its path. The desktop app 2.43.1 instead gives up all files from the '
        + 'home folder when the project files alone are over the limit.',
      evidence: 'observed',
      ref: 'over the shared budget the largest file is only named; small home files stay when they still fit',
    },
    'no-nested': { claim: 'Files below the launch directory are never loaded.', evidence: 'observed', ref: 'nothing below the launch directory loads' },
    'same-file': { claim: 'A file reached through several links loads once.', evidence: 'observed', ref: 'links to one file load it once' },
    'broken-link': { claim: 'A link to a file that does not exist is skipped without a message.', evidence: 'observed', ref: 'a link to nothing is skipped' },
  },
  configDir: { default: '~/.gemini' },
  user: [
    ...['AGENTS.md', 'GEMINI.md', 'config/AGENTS.md', 'config/GEMINI.md'].map((path): Slot => ({ ...plain(path, 'user-file'), id: `user:${path}`, leads: true })),
    ...rulesFolder('config/rules').map((slot): Slot => ({ ...slot, id: `user:${slot.id}` })),
  ],
  walk: { stop: { at: 'marker', markers: ['.git'] }, order: 'root-first', fact: 'walk' },
  slots: [
    ...NAMES.map((name) => plain(name, 'per-dir')),
    ...FOLDERS.flatMap((dir) => NAMES.map((name) => plain(`${dir}/${name}`, 'per-dir'))),
    ...FOLDERS.flatMap((dir) => rulesFolder(`${dir}/rules`)),
  ],
  belowLaunchDir: { mode: 'never', fact: 'no-nested' },
  block: {
    paste: {
      slot: { id: 'pasted', names: [], accept: 'readable', clean: { ...ruleText, trim: 'always' }, fact: 'paste' },
      facts: { load: 'paste', tooDeep: 'paste-depth', missing: 'paste-missing', outside: 'paste-outside' },
    },
    cutAt: { max: 24_000, note: '\n<truncated % bytes>', fact: 'file-cap' },
    budget: { id: 'rules', max: 20_000, bytesPerToken: 3, fact: 'budget' },
    fact: 'order',
  },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  configFiles: [],
  notInspectable: [
    'how the desktop app differs over the shared limit: app 2.43.1 then drops files from the home folder that agy 1.6.4 still loads',
    'rules.json files, which can leave out rules or add others, and personal_customization_dir in .gemini/config.json',
    'rules that plugins bring, and folders added with --add-dir',
  ],
};
