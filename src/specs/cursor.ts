import type { Cleaning, Slot, ToolSpec } from '../core/types.ts';

/**
 * Nothing here was observed in a running Cursor. What the documentation says is marked `docs`; the rest is `assumed`.
 * Cursor was renamed Grok Build on 2026-11-30 (see the banner on https://cursor.com/blog/joining-spacex), and
 * cursor.com/docs/rules and docs.cursor.com/context/rules redirect to the page below, which still describes
 * `.cursor/rules`. The page is about the Agents Window; the terminal UI and the IDE are said to read the same rules.
 */
const DOCS = 'https://docs.grok.com/build/agents-window/rules';
const THREAD = 'https://forum.cursor.com/t/nested-skills-vs-nested-agents-md-files-vs-nested-rules-mdc-files/176611 (community thread)';

const clean: Cleaning = { bom: true, frontmatter: true };
const shared = { accept: 'non-blank', clean } as const;

export const cursor: ToolSpec = {
  id: 'cursor',
  name: 'Cursor',
  short: 'Grok app',
  verified: { version: 'not run', date: '2026-12-24' },
  facts: {
    walk: {
      claim: 'Files load from the project folder, which honor takes to be the nearest folder with .git, down to the launch directory.',
      evidence: 'assumed',
      ref: `${DOCS} says "project root" without defining it`,
      assumption: 'A-CU-1',
    },
    'per-dir': {
      claim: 'AGENTS.md is read in the project root, and its instructions combine with those of folders below it. The closest one wins.',
      evidence: 'docs',
      ref: DOCS,
    },
    'on-read': {
      claim: 'AGENTS.md files and .cursor/rules folders below the launch directory apply when work happens in their folder or below it.',
      evidence: 'docs',
      ref: `${DOCS}; ${THREAD}`,
    },
    'rule-gate': {
      claim:
        'A rule file is .mdc in .cursor/rules. alwaysApply: true loads it for every request and ignores globs. Otherwise globs attach it when a '
        + 'matching file is in context; a description alone leaves it to the model; with none of the three only an @-mention adds it.',
      evidence: 'docs',
      ref: DOCS,
    },
    globs: {
      claim: 'globs in a rule frontmatter select the files that attach the rule. They are matched like gitignore patterns from the folder that holds .cursor.',
      evidence: 'assumed',
      ref: `${DOCS} names globs but not their syntax or base folder; ${THREAD} says nested rules use their own folder`,
      assumption: 'A-CU-2',
    },
    'glob-case': {
      claim: 'Patterns in globs ignore upper and lower case.',
      evidence: 'assumed',
      ref: 'no source; copied from the other tools',
      assumption: 'A-CU-3',
    },
    'rule-order': {
      claim: 'Rules load in alphabetical order, before AGENTS.md. Cursor says that all applicable rules are merged and gives no order.',
      evidence: 'assumed',
      ref: DOCS,
      assumption: 'A-CU-4',
    },
    'same-file': { claim: 'A file reached twice through links loads once.', evidence: 'assumed', ref: 'no source', assumption: 'A-CU-5' },
    'broken-link': { claim: 'A link to a file that does not exist is skipped.', evidence: 'assumed', ref: 'no source', assumption: 'A-CU-5' },
  },
  // Cursor keeps user rules in its settings. ~/.cursor holds other files, and no variable that moves it is known.
  configDir: { default: '~/.cursor' },
  user: [],
  walk: { stop: { at: 'marker', markers: ['.git'] }, order: 'root-first', fact: 'walk' },
  slots: [
    {
      ...shared,
      id: 'rules',
      names: [],
      folder: { path: '.cursor/rules', ending: '.mdc' },
      patterns: {
        key: 'globs',
        base: 'slot-folder',
        lookalikes: ['paths', 'glob', 'pattern', 'patterns', 'applyTo'],
        gate: { key: 'alwaysApply', descriptionKey: 'description', fact: 'rule-gate' },
        fact: 'globs',
        caseFact: 'glob-case',
      },
      fact: 'rule-order',
    } satisfies Slot,
    { ...shared, id: 'agents-md', names: ['AGENTS.md'], fact: 'per-dir' } satisfies Slot,
  ],
  belowLaunchDir: { mode: 'on-read', slotOrder: ['rules', 'agents-md'], fact: 'on-read' },
  sameFile: 'real-path',
  sameFileFact: 'same-file',
  brokenLinkFact: 'broken-link',
  limits: [],
  configFiles: [],
  notInspectable: [
    'user rules and team rules, which are set in the app or a dashboard',
    'a legacy .cursorrules file, which the rules page does not mention',
    'plain .md files in .cursor/rules, which the rules page says the Agents Window ignores and the terminal UI reads',
    'the .cursor/rules/<name>/RULE.md folder format, which a community report says works and honor does not model',
  ],
};
