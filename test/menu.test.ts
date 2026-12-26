import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { buildArgv, formatCommand, type MenuPrompts, type MenuSettings, quote, runMenuFlow, splitFramedOutput, wantsMenu } from '../src/cli/menu.ts';
import { RULES } from '../src/lint/types.ts';
import { specs } from '../src/specs/index.ts';
import { inMemory } from './harness.ts';

const CANCEL = Symbol('cancel');

function setup() {
  const { env } = inMemory({ home: { '.codex/AGENTS.md': 'G\n' }, files: { 'AGENTS.md': 'ROOT\n' }, expect: [] });
  const io: Omit<Io, 'out' | 'err'> = { ...env, cwd: '/w/repo', tty: false };
  const run = (argv: string[]) => {
    let out = '';
    let err = '';
    const code = main(argv, { ...io, out: (t) => (out += t), err: (t) => (err += t) });
    return { out, err, code };
  };
  const settings: MenuSettings = {
    run,
    platform: 'linux',
    colour: false,
    ascii: true,
    repoName: 'repo',
    tools: specs.map((s) => ({ id: s.id, name: s.name, short: s.short })),
    rules: Object.entries(RULES).map(([id, info]) => ({ id, name: info.name, severity: info.severity })),
  };
  return { run, settings };
}

function scripted(answers: (string | symbol)[]) {
  const queue = [...answers];
  const log: { kind: string; message?: string; options?: { value: string; label: string; hint?: string | undefined }[] }[] = [];
  const next = () => {
    if (queue.length === 0) throw new Error('unexpected extra prompt');
    return queue.shift()!;
  };
  const prompts: MenuPrompts = {
    intro: (title) => log.push({ kind: 'intro', message: title }),
    step: (message) => log.push({ kind: 'step', message }),
    message: (text) => log.push({ kind: 'message', message: text }),
    error: (text) => log.push({ kind: 'error', message: text }),
    outro: (message) => log.push({ kind: 'outro', message }),
    cancel: (message) => log.push({ kind: 'cancel', message }),
    select: async (opts) => {
      log.push({ kind: 'select', message: opts.message, options: opts.options });
      return next() as never;
    },
    autocomplete: async (opts) => {
      log.push({ kind: 'autocomplete', message: opts.message, options: opts.options });
      return next() as never;
    },
    text: async (opts) => {
      log.push({ kind: 'text', message: opts.message });
      const answer = next();
      if (typeof answer === 'string' && opts.validate) {
        const problem = opts.validate(answer);
        if (problem) throw new Error(`validation failed: ${problem}`);
      }
      return answer;
    },
    isCancel: (value): value is symbol => value === CANCEL,
  };
  return { prompts, log };
}

describe('--check', () => {
  test('is the same as no mode', () => {
    const { run } = setup();
    expect(run(['--check', '--ascii'])).toEqual(run(['--ascii']));
    expect(run(['--check', '--strict', '--json']).code).toBe(0);
  });
  test('does not combine with another mode', () => {
    expect(setup().run(['--check', '--list'])).toMatchObject({ code: 64, err: 'honor: --check and --list cannot be used together\n' });
    expect(setup().run(['--check', '--explain', 'HN201']).code).toBe(64);
  });
});

describe('when the menu opens', () => {
  const at = { args: 0, stdin: true, stdout: true, env: {} };
  test('only for a bare honor in a terminal outside CI', () => {
    expect(wantsMenu(at)).toBe(true);
    expect(wantsMenu({ ...at, env: { CI: 'false' } })).toBe(true);
    for (const other of [{ args: 1 }, { stdin: false }, { stdout: false }, { env: { CI: 'true' } }]) expect(wantsMenu({ ...at, ...other })).toBe(false);
  });
});

describe('menu flow (@clack/prompts)', () => {
  test('check runs immediately with personal files included by default', async () => {
    const { settings } = setup();
    const { prompts, log } = scripted(['check']);
    const done = await runMenuFlow(prompts, settings);
    expect(done).toMatchObject({ command: 'honor --check --scope all', code: 0 });
    expect(done.out).toContain('No problems');
    expect(log[0]).toMatchObject({ kind: 'intro', message: 'honor - repo' });
    expect(log.find((e) => e.kind === 'step')).toMatchObject({ kind: 'step', message: '$ honor --check --scope all' });
    expect(log.find((e) => e.kind === 'message')!.message).toContain('No problems');
    expect(log.at(-1)).toMatchObject({ kind: 'outro', message: 'honor --list shows every file and why' });
  });

  test('toggling personal files switches to --scope repo and returns to the menu', async () => {
    const { settings } = setup();
    const { prompts, log } = scripted(['scope', 'list']);
    const done = await runMenuFlow(prompts, settings);
    expect(done).toMatchObject({ command: 'honor --list --scope repo', code: 0 });
    expect(done.out).not.toContain('~/.codex');
    const selects = log.filter((entry) => entry.kind === 'select');
    expect(selects).toHaveLength(2);
    expect(selects[0]!.options!.find((o) => o.value === 'scope')!.label).toContain('included');
    expect(selects[1]!.options!.find((o) => o.value === 'scope')!.label).toContain('repo only');
  });

  test('compare asks for two tools and never offers the same one twice', async () => {
    const { settings } = setup();
    const { prompts, log } = scripted(['diff', 'claude', 'codex']);
    const done = await runMenuFlow(prompts, settings);
    expect(done).toMatchObject({ command: 'honor --diff claude,codex --scope all', code: 0 });
    const toolSelects = log.filter((entry) => entry.kind === 'select').slice(1);
    expect(toolSelects).toHaveLength(2);
    expect(toolSelects[1]!.options!.map((o) => o.value)).not.toContain('claude');
  });

  test('find asks for text, and handles text starting with a dash', async () => {
    const { settings } = setup();
    const { prompts } = scripted(['find', '-RO p q']);
    const done = await runMenuFlow(prompts, settings);
    expect(done).toMatchObject({ command: "honor --find='-RO p q' --scope all", code: 3 });
  });

  test('find validates empty and multiline input', async () => {
    const { settings } = setup();
    const { prompts: emptyPrompts } = scripted(['find', '   ']);
    await expect(runMenuFlow(emptyPrompts, settings)).rejects.toThrow('Enter the text to look for');
    const { prompts: multiPrompts } = scripted(['find', 'a\nb']);
    await expect(runMenuFlow(multiPrompts, settings)).rejects.toThrow('one line');
  });

  test('explain offers every rule via autocomplete and runs --explain', async () => {
    const { settings } = setup();
    const { prompts, log } = scripted(['explain', 'HN201']);
    const done = await runMenuFlow(prompts, settings);
    expect(done).toMatchObject({ command: 'honor --explain HN201', code: 0 });
    expect(done.out).toContain('HN201 broken-import');
    const auto = log.find((entry) => entry.kind === 'autocomplete')!;
    expect(auto.options!.map((o) => o.value)).toEqual(Object.keys(RULES));
  });

  test('budget and help run cleanly', async () => {
    const { settings } = setup();
    expect(await runMenuFlow(scripted(['budget']).prompts, settings)).toMatchObject({ command: 'honor --budget --scope all', code: 0 });
    expect(await runMenuFlow(scripted(['help']).prompts, settings)).toMatchObject({ command: 'honor --help', code: 0 });
  });

  test('cancelling at any prompt exits cleanly with code 0', async () => {
    const { settings } = setup();
    for (const sequence of [[CANCEL], ['diff', CANCEL], ['diff', 'claude', CANCEL], ['find', CANCEL], ['explain', CANCEL]]) {
      const { prompts, log } = scripted(sequence);
      expect(await runMenuFlow(prompts, settings)).toEqual({ command: null, out: '', err: '', code: 0 });
      expect(log.at(-1)).toMatchObject({ kind: 'cancel', message: 'Cancelled' });
    }
  });

  test('quotes and formats commands for the shell of the platform', () => {
    expect(quote('claude,codex', 'linux')).toBe('claude,codex');
    expect(quote("it's $x", 'linux')).toBe(`'it'\\''s $x'`);
    expect(quote('C:\\my repo', 'win32')).toBe('"C:\\my repo"');
    expect(quote("it's $x", 'win32')).toBe("'it''s $x'");
    expect(buildArgv('find', false, '-x')).toEqual(['--find=-x', '--scope', 'repo']);
    expect(formatCommand(['--find=-x y', '--scope', 'repo'], 'linux')).toBe("honor --find='-x y' --scope repo");
    expect(splitFramedOutput('┌  repo\n│\n◆  Title\n│\n└  Footer\n')).toEqual({ framed: true, body: '│\n◆  Title', footer: 'Footer' });
    expect(splitFramedOutput('plain output\n')).toEqual({ framed: false });
  });
});
