import { describe, expect, test } from 'vitest';
import { type Io, main } from '../src/cli/main.ts';
import { createMenu, type Done, type Key, quote, wantsMenu } from '../src/cli/menu.ts';
import { inMemory } from './harness.ts';

function setup() {
  const { env } = inMemory({ home: { '.codex/AGENTS.md': 'G\n' }, files: { 'AGENTS.md': 'ROOT\n' }, expect: [] });
  const io: Omit<Io, 'out' | 'err'> = { ...env, cwd: '/w/repo', tty: false };
  const run = (argv: string[]) => {
    let out = '';
    let err = '';
    const code = main(argv, { ...io, out: (t) => (out += t), err: (t) => (err += t) });
    return { out, err, code };
  };
  const menu = createMenu({ run, platform: 'linux', colour: false, ascii: true });
  let done: Done | null = null;
  const press = (...keys: (string | Key)[]) => {
    for (const k of keys) done = menu.press(typeof k === 'string' ? { name: k } : k);
  };
  const type = (text: string) => press(...[...text].map((char) => ({ char })));
  return { menu, press, type, run, done: () => done };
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

describe('menu', () => {
  const down = (n: number) => Array<string>(n).fill('down');

  test('one enter runs the check, with personal files', () => {
    const m = setup();
    expect(m.menu.screen()).toContain('$ honor --check --scope all');
    expect(m.menu.screen()).not.toContain('\x1b');
    m.press('return');
    expect(m.done()).toMatchObject({ command: 'honor --check --scope all', code: 0 });
    expect(m.done()!.out).toContain('No problems');
  });

  test('p leaves personal files out', () => {
    const m = setup();
    m.press(...down(1), { char: 'p' });
    expect(m.menu.screen()).toContain('$ honor --list --scope repo');
    m.press('return');
    expect(m.done()).toMatchObject({ command: 'honor --list --scope repo', code: 0 });
    expect(m.done()!.out).not.toContain('~/.codex');
  });

  test('compare asks for two tools and never offers the same one twice', () => {
    const m = setup();
    m.press(...down(2), 'return', 'return');
    expect(m.menu.screen()).toContain('Compare claude with?');
    expect(m.menu.screen()).not.toMatch(/^[> ] claude/m);
    m.press('return');
    expect(m.done()).toMatchObject({ command: 'honor --diff claude,codex --scope all', code: 0 });
  });

  test('find asks for text, and takes text that starts with a dash', () => {
    const m = setup();
    m.press(...down(3), 'return', 'return');
    expect(m.menu.screen()).toContain('type the text to look for');
    m.type('-RO');
    m.press('backspace');
    m.type('O p q');
    m.press('return');
    expect(m.done()).toMatchObject({ command: "honor --find='-RO p q' --scope all", code: 3 });
  });

  test('a wrong rule shows the error and asks again', () => {
    const m = setup();
    m.press(...down(5), 'return');
    m.type('HN999');
    m.press('return');
    expect(m.done()).toBeNull();
    expect(m.menu.screen()).toContain('unknown rule HN999');
  });

  test('escape goes back, then quits; ctrl+c quits anywhere', () => {
    const m = setup();
    m.press(...down(2), 'return', 'return', 'escape');
    expect(m.menu.screen()).toContain('Which tool?');
    m.press('escape');
    expect(m.menu.screen()).toContain('which instructions really load');
    m.press('escape');
    expect(m.done()).toEqual({ command: null, out: '', err: '', code: 0 });
    const other = setup();
    other.press(...down(3), 'return', { name: 'c', ctrl: true });
    expect(other.done()).toMatchObject({ command: null, code: 0 });
  });

  test('? shows the help, where the other flags are', () => {
    const m = setup();
    m.press({ char: '?' });
    expect(m.done()).toMatchObject({ command: 'honor --help', code: 0 });
  });

  test('quotes for the shell of the platform', () => {
    expect(quote('claude,codex', 'linux')).toBe('claude,codex');
    expect(quote("it's $x", 'linux')).toBe(`'it'\\''s $x'`);
    expect(quote('C:\\my repo', 'win32')).toBe('"C:\\my repo"');
    expect(quote("it's $x", 'win32')).toBe("'it''s $x'");
  });
});
