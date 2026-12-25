/**
 * The menu that a bare `honor` opens. It only builds an argument list and hands it to the same code the
 * flags use, so the two cannot drift apart. Reading keys and drawing are the caller's work.
 */
import { specs } from '../specs/index.ts';
import type { Platform } from '../core/types.ts';

export interface Key {
  name?: string | undefined;
  ctrl?: boolean | undefined;
  /** What the key types, if anything. */
  char?: string | undefined;
}

export interface Ran {
  out: string;
  err: string;
  code: number;
}

export interface Done extends Ran {
  /** The command as it could be typed, or null when the person quit. */
  command: string | null;
}

interface Settings {
  run(argv: string[]): Ran;
  platform: Platform;
  colour: boolean;
  ascii: boolean;
}

const TOOL_IDS = specs.map((s) => s.id);

/** What a command still needs before it can run. Most need nothing. */
type Asks = 'nothing' | 'tools' | 'text' | 'rule';

const COMMANDS: { name: string; about: string; flag: string; asks: Asks }[] = [
  { name: 'Check', about: 'find lost instructions', flag: '--check', asks: 'nothing' },
  { name: 'List', about: 'what each tool loads', flag: '--list', asks: 'nothing' },
  { name: 'Compare', about: 'two tools side by side', flag: '--diff', asks: 'tools' },
  { name: 'Find', about: 'where a rule reaches', flag: '--find', asks: 'text' },
  { name: 'Budget', about: 'what is always loaded', flag: '--budget', asks: 'nothing' },
  { name: 'Explain', about: 'what a rule code means', flag: '--explain', asks: 'rule' },
];

/** Only a bare `honor` with a person at both ends opens the menu, so hooks, CI and pipes never wait. */
export function wantsMenu(at: { args: number; stdin: boolean; stdout: boolean; env: Record<string, string | undefined> }): boolean {
  const ci = at.env.CI !== undefined && !['', '0', 'false'].includes(at.env.CI);
  return at.args === 0 && at.stdin && at.stdout && !ci;
}

/** Quoted so that the printed command can be pasted back into the platform's shell. */
export function quote(arg: string, platform: Platform): string {
  const windows = platform === 'win32';
  if ((windows ? /^[\w.,:/\\=-]+$/ : /^[\w.,:/=-]+$/).test(arg)) return arg;
  if (windows) return /["$`]/.test(arg) ? `'${arg.replaceAll("'", "''")}'` : `"${arg}"`;
  return `'${arg.replaceAll("'", "'\\''")}'`;
}

export function createMenu(settings: Settings) {
  const { ascii } = settings;
  const paint = (code: number, value: string): string => (settings.colour ? `\x1b[${code}m${value}\x1b[0m` : value);
  const bold = (v: string) => paint(1, v);
  const dim = (v: string) => paint(2, v);
  const cyan = (v: string) => paint(36, v);
  const green = (v: string) => paint(32, v);
  const yellow = (v: string) => paint(33, v);
  const red = (v: string) => paint(31, v);
  const mark = ascii
    ? { cursor: '>', on: 'x', off: '-', crumb: '>', dot: '-', move: 'up/down', caret: '_' }
    : { cursor: '❯', on: '✔', off: '–', crumb: '›', dot: '·', move: '↑↓', caret: '▏' };

  let homeAt = 0;
  /** The command that is asking for something, or null on the first screen. */
  let asking: (typeof COMMANDS)[number] | null = null;
  let at = 0;
  let first: string | null = null;
  let typed = '';
  let error = '';
  let personal = true;

  const choices = () => TOOL_IDS.filter((id) => id !== first);

  /** The argument list for a command, with what has been given so far. */
  function argv(command: (typeof COMMANDS)[number], value: string): string[] {
    const { flag, asks } = command;
    if (asks === 'rule') return [flag, value];
    const scope = ['--scope', personal ? 'all' : 'repo'];
    if (asks === 'nothing') return [flag, ...scope];
    // A value that starts with a dash would be read as the next flag.
    return [...(value.startsWith('-') ? [`${flag}=${value}`] : [flag, value]), ...scope];
  }

  const shown = (args: string[]): string =>
    ['honor', ...args.map((a) => {
      const flag = /^(--[\w-]+=)(.*)$/s.exec(a);
      return flag ? flag[1]! + quote(flag[2]!, settings.platform) : quote(a, settings.platform);
    })].join(' ');

  function finish(args: string[]): Done | null {
    const ran = settings.run(args);
    // A wrong value is fixed here rather than by starting again.
    if (ran.code === 64 || ran.code === 66) {
      error = (ran.err || ran.out).trim().replace(/^honor: /, '');
      return null;
    }
    return { command: shown(args), ...ran };
  }

  const quit: Done = { command: null, out: '', err: '', code: 0 };

  function press(key: Key): Done | null {
    if (key.ctrl && key.name === 'c') return quit;
    error = '';
    const enter = key.name === 'return';
    const step = key.name === 'up' ? -1 : key.name === 'down' ? 1 : 0;

    if (asking === null) {
      if (key.name === 'escape' || key.char === 'q') return quit;
      if (key.char === '?') return finish(['--help']);
      if (key.char === 'p') personal = !personal;
      else if (step !== 0) homeAt = (homeAt + step + COMMANDS.length) % COMMANDS.length;
      else if (enter) {
        const command = COMMANDS[homeAt]!;
        if (command.asks === 'nothing') return finish(argv(command, ''));
        asking = command;
        at = 0;
        first = null;
        typed = '';
      }
      return null;
    }

    if (key.name === 'escape') {
      // One step back: from the second tool to the first, otherwise to the first screen.
      if (first === null) asking = null;
      first = null;
      at = 0;
    } else if (asking.asks === 'tools') {
      if (step !== 0) at = (at + step + choices().length) % choices().length;
      else if (enter && first === null) {
        first = choices()[at]!;
        at = 0;
      } else if (enter) return finish(argv(asking, `${first},${choices()[at]!}`));
    } else if (enter) {
      if (typed.trim() === '') error = asking.asks === 'text' ? 'type the text to look for first' : 'type a rule code such as HN201 first';
      else return finish(argv(asking, typed.trim()));
    } else if (key.name === 'backspace') typed = [...typed].slice(0, -1).join('');
    else if (!key.ctrl && key.char !== undefined && !/[\x00-\x1f\x7f]/.test(key.char)) typed += key.char;
    return null;
  }

  const line = (selected: boolean, label: string, about: string): string =>
    `${selected ? cyan(`${mark.cursor} ${label.padEnd(9)}`) : `  ${label.padEnd(9)}`}${about === '' ? '' : ` ${dim(about)}`}`.trimEnd();
  const hint = (...parts: string[]) => dim(parts.join(` ${mark.dot} `));
  const preview = (args: string[]) => `${dim('$')} ${green(shown(args))}`;

  function screen(): string {
    const out: string[] = [];
    if (asking === null) {
      const command = COMMANDS[homeAt]!;
      const placeholder = { nothing: '', tools: 'tool,tool', text: 'text', rule: 'rule' }[command.asks];
      out.push(`${bold('honor')} ${dim('which instructions really load')}`, '');
      COMMANDS.forEach((c, i) => out.push(line(i === homeAt, c.name, c.about)));
      out.push('', `  Personal files ${personal ? green(mark.on) : dim(mark.off)}`, '', preview(argv(command, placeholder)));
      out.push(hint('enter run', 'p personal files', '? help', 'esc quit'));
    } else {
      out.push(`${bold('honor')} ${dim(mark.crumb)} ${cyan(asking.name.toLowerCase())}`, '');
      if (asking.asks === 'tools') {
        out.push(first === null ? 'Which tool?' : `Compare ${yellow(first)} with?`, '');
        choices().forEach((id, i) => out.push(line(i === at, id, '')));
        out.push('', hint(`${mark.move} move`, 'enter pick', 'esc back'));
      } else {
        out.push(`${asking.asks === 'text' ? 'Text to find' : 'Rule code'}: ${yellow(typed)}${mark.caret}`);
        out.push('', hint('enter run', 'esc back'));
      }
    }
    if (error !== '') out.push('', red(error));
    return `${out.join('\n')}\n`;
  }

  return { screen, press };
}
