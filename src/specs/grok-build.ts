import type { Cleaning, Slot, ToolSpec } from '../core/types.ts';

/**
 * Cursor was renamed Grok Build on 2026-11-30 (see the banner on https://cursor.com/blog/joining-spacex), and
 * cursor.com/docs/rules and docs.cursor.com/context/rules redirect to the page below.
 * Facts marked `observed` were compared with the loader that ships inside the app (conformance/grok-build.ts). It decides
 * which files are collected and sent; the prompt itself is put together on a server, where nobody can look.
 */
const DOCS = 'https://docs.grok.com/build/agents-window/rules';
const THREAD = 'https://forum.cursor.com/t/nested-skills-vs-nested-agents-md-files-vs-nested-rules-mdc-files/176611 (community thread)';

const clean: Cleaning = { bom: true, frontmatter: true };
const shared = { accept: 'non-blank', clean } as const;
/** These arrive with their frontmatter, unlike rules. */
const markdown = { accept: 'non-blank', clean: { bom: true }, sameText: { fact: 'same-text' }, cutAt: { max: 102_400, fact: 'file-cap' } } as const;
/** Read while "Include Third-Party Plugins, Skills, and Other Configs" is on, which it is unless someone turns it off. */
const thirdParty = { ...markdown, foreign: true, fact: 'third-party' } as const;

export const grokBuild: ToolSpec = {
  id: 'grok-build',
  name: 'Grok Build',
  short: 'Grok Build',
  formerly: 'Cursor',
  verified: { version: '3.36.4', date: '2026-12-25' },
  facts: {
    walk: {
      claim: 'Files load from the filesystem root down to the launch directory. A git repo does not stop the walk.',
      evidence: 'observed',
      ref: 'walk goes past the git root',
    },
    'per-dir': {
      claim: 'AGENTS.md is read in every folder on the walk, with its frontmatter.',
      evidence: 'observed',
      ref: 'frontmatter stays in AGENTS.md',
    },
    'third-party': {
      claim: 'CLAUDE.md and CLAUDE.local.md load too, not instead of AGENTS.md, while the setting for third-party configs is on. It is on by default. Imports in them stay text.',
      evidence: 'observed',
      ref: 'CLAUDE.md and CLAUDE.local.md load beside AGENTS.md',
    },
    legacy: {
      claim: 'A .cursorrules file in the root of the repo loads.',
      evidence: 'observed',
      ref: '.cursorrules counts at the repo root only',
    },
    'same-text': {
      claim: 'Of AGENTS.md, CLAUDE.md and CLAUDE.local.md files with the same text, only the first loads when the others are in its folder or below. AGENTS.md comes first.',
      evidence: 'observed',
      ref: 'the same text loads once',
    },
    'file-cap': {
      claim: 'Each AGENTS.md, CLAUDE.md or CLAUDE.local.md is cut after 100 KB (102,400 bytes).',
      evidence: 'observed',
      ref: 'a file over 100 KB is cut',
    },
    'on-read': {
      claim: 'AGENTS.md files and .cursor/rules folders below the launch directory apply when work happens in their folder or below it.',
      evidence: 'docs',
      ref: `${DOCS}; ${THREAD}`,
    },
    'on-read-names': {
      claim:
        'Below the launch directory, AGENTS.md, CLAUDE.md and CLAUDE.local.md are found only in exactly that spelling. On the way down to the launch '
        + 'directory a disk that ignores case also opens other spellings, such as agents.md.',
      evidence: 'observed',
      ref: 'conformance/grok-build.ts on Windows, 2026-12-26',
    },
    'rule-gate': {
      claim:
        'A rule file is .mdc in .cursor/rules. alwaysApply: true loads it for every request and ignores globs. Otherwise globs attach it when a '
        + 'matching file is in context; a description alone leaves it to the model; with none of the three only an @-mention adds it.',
      evidence: 'docs',
      ref: DOCS,
    },
    globs: {
      claim: 'globs in a rule frontmatter select the files that attach the rule. They start from the folder that holds .cursor, and one without a slash, such as *.ts, matches only files directly in it.',
      evidence: 'assumed',
      ref: `${DOCS} says that *.ts matches in the root only and names no base folder for nested rules; ${THREAD} says nested rules use their own folder`,
      assumption: 'A-CU-2',
    },
    'glob-case': {
      claim: 'Patterns in globs ignore upper and lower case.',
      evidence: 'assumed',
      ref: 'no source; copied from the other tools',
      assumption: 'A-CU-3',
    },
    'rule-order': {
      claim: 'Rules load in alphabetical order, before AGENTS.md. The rules page says that all applicable rules are merged and gives no order.',
      evidence: 'assumed',
      ref: DOCS,
      assumption: 'A-CU-4',
    },
    'same-file': { claim: 'A file reached twice through links loads once.', evidence: 'observed', ref: 'a link to a file that loads is the same file' },
    'broken-link': { claim: 'A link to a file that does not exist is skipped.', evidence: 'observed', ref: 'a link to nothing is skipped' },
  },
  // The app keeps user rules in its settings. ~/.cursor holds other files, and no variable that moves it is known.
  configDir: { default: '~/.cursor' },
  user: [],
  walk: { stop: { at: 'filesystem-root', inclusive: true }, order: 'root-first', fact: 'walk' },
  slots: [
    { id: 'cursorrules', names: ['.cursorrules'], accept: 'non-blank', clean: { bom: true }, rootOnly: true, fact: 'legacy' } satisfies Slot,
    {
      ...shared,
      id: 'rules',
      names: [],
      folder: { path: '.cursor/rules', ending: '.mdc' },
      patterns: {
        key: 'globs',
        base: 'slot-folder',
        anchored: true,
        lookalikes: ['paths', 'glob', 'pattern', 'patterns', 'applyTo'],
        gate: { key: 'alwaysApply', descriptionKey: 'description', fact: 'rule-gate' },
        fact: 'globs',
        caseFact: 'glob-case',
      },
      fact: 'rule-order',
    } satisfies Slot,
    { ...markdown, id: 'agents-md', names: ['AGENTS.md'], fact: 'per-dir' } satisfies Slot,
    { ...thirdParty, id: 'claude-md', names: ['CLAUDE.md'] } satisfies Slot,
    { ...thirdParty, id: 'claude-local', names: ['CLAUDE.local.md'], scope: 'local' } satisfies Slot,
  ],
  belowLaunchDir: { mode: 'on-read', slotOrder: ['rules', 'agents-md', 'claude-md', 'claude-local'], exactNames: { fact: 'on-read-names' }, fact: 'on-read' },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  configFiles: [],
  notInspectable: [
    'user rules and team rules, which are set in the app or a dashboard',
    'the setting that leaves out CLAUDE.md files ("Include Third-Party Plugins, Skills, and Other Configs"), and files that .cursorignore lists',
    'plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads',
    'the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model',
  ],
};
