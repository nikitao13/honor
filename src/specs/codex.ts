import type { ToolSpec } from '../core/types.ts';

const SOURCE = 'https://github.com/openai/codex/blob/cc8ab2ea5654c15673ca3095fee461c88429a0c3/codex-rs';

export const codex: ToolSpec = {
  id: 'codex',
  name: 'Codex',
  short: 'Codex',
  verified: { version: '0.180.0', date: '2026-12-24' },
  facts: {
    'user-file': {
      claim: 'The first of AGENTS.override.md and AGENTS.md in CODEX_HOME that is not blank is loaded, trimmed, outside the size limit.',
      evidence: 'observed',
      ref: 'blank user override falls through',
    },
    walk: {
      claim: 'Files load from the nearest directory with a root marker down to the launch directory. Without a marker only the launch directory is searched.',
      evidence: 'observed',
      ref: 'three-level walk loads root first',
    },
    'per-dir': {
      claim: 'One file per directory: the first candidate that exists, even when it is blank.',
      evidence: 'observed',
      ref: 'blank project override loses the real file',
    },
    'no-nested': {
      claim: 'Files below the launch directory are never loaded.',
      evidence: 'observed',
      ref: 'three-level walk loads root first',
    },
    cap: {
      claim: 'Project files share project_doc_max_bytes, spent from the root down. The file that crosses it is cut at that byte and later files are skipped.',
      evidence: 'observed',
      ref: 'shared budget cuts the second file and drops the third',
    },
    'read-error': {
      claim: 'If one project file cannot be read, no project file is loaded.',
      evidence: 'source',
      ref: `${SOURCE}/core/src/agents_md.rs`,
    },
    trust: {
      claim: 'Project files are skipped only when the project is marked untrusted. Project config applies only when it is marked trusted.',
      evidence: 'source',
      ref: `${SOURCE}/config/src/loader/mod.rs`,
    },
    'broken-link': {
      claim: 'A link to a file that does not exist is skipped without a message, and the next candidate is tried.',
      evidence: 'observed',
      ref: 'links to nothing are skipped',
    },
  },
  configDir: { env: 'CODEX_HOME', default: '~/.codex', desktopApp: 'the ChatGPT desktop app' },
  user: [
    { id: 'user', names: ['AGENTS.override.md', 'AGENTS.md'], accept: 'non-blank', clean: { trim: 'always' }, fact: 'user-file' },
  ],
  walk: {
    stop: { at: 'marker', markers: { config: 'project_root_markers', default: ['.git'], userOnly: true } },
    order: 'root-first',
    fact: 'walk',
  },
  slots: [
    {
      id: 'project',
      names: ['AGENTS.override.md', 'AGENTS.md'],
      extraNames: { config: 'project_doc_fallback_filenames', default: [] },
      accept: 'exists',
      readErrorDropsAll: { fact: 'read-error' },
      fact: 'per-dir',
    },
  ],
  belowLaunchDir: { mode: 'never', fact: 'no-nested' },
  sameFile: 'path',
  brokenLinkFact: 'broken-link',
  limits: [
    {
      id: 'project-docs',
      slots: ['project'],
      max: { config: 'project_doc_max_bytes', default: 32768 },
      zeroDisables: true,
      over: 'cut-bytes',
      fact: 'cap',
    },
  ],
  configFiles: [
    {
      path: { win32: '%ProgramData%/OpenAI/Codex/config.toml', darwin: '/etc/codex/config.toml', linux: '/etc/codex/config.toml' },
      at: 'system',
      format: 'toml',
    },
    { path: 'config.toml', at: 'config-dir', format: 'toml' },
    { path: '.codex/config.toml', at: 'walk', format: 'toml', needsTrust: true },
  ],
  trust: { table: 'projects', key: 'trust_level', trusted: 'trusted', untrusted: 'untrusted', fact: 'trust' },
  notInspectable: ['Codex settings pushed by an organisation, and settings given with -c or --profile'],
};
