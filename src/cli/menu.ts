/**
 * Interactive CLI menu workflow for bare `honor`.
 * Builds the exact same argument list that the CLI flags use, so interactive and flag modes never drift.
 * UI prompts are injected so `@clack/prompts` stays lazy-loaded in `terminal.ts` and the flow stays unit-testable.
 */
import type { Platform } from '../core/types.ts';
export { wantsMenu } from './wants-menu.ts';

export interface Ran {
  out: string;
  err: string;
  code: number;
}

export interface Done extends Ran {
  /** The command as it could be typed, or null when the user cancelled. */
  command: string | null;
}

export interface MenuTool {
  id: string;
  name: string;
  short: string;
}

export interface MenuRule {
  id: string;
  name: string;
  severity: string;
}

export interface PromptOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string | undefined;
}

export interface MenuPrompts {
  intro(title: string): void;
  step(message: string): void;
  message(text: string): void;
  error(text: string): void;
  outro(message: string): void;
  cancel(message: string): void;
  select<T extends string>(opts: {
    message: string;
    options: PromptOption<T>[];
    initialValue?: T | undefined;
    maxItems?: number | undefined;
  }): Promise<T | symbol>;
  autocomplete<T extends string>(opts: {
    message: string;
    options: PromptOption<T>[];
    placeholder?: string | undefined;
    maxItems?: number | undefined;
  }): Promise<T | symbol>;
  text(opts: {
    message: string;
    placeholder?: string | undefined;
    validate?: ((value: string | undefined) => string | undefined) | undefined;
  }): Promise<string | symbol>;
  isCancel(value: unknown): value is symbol;
}

export interface MenuSettings {
  run(argv: string[]): Ran;
  platform: Platform;
  colour: boolean;
  ascii: boolean;
  repoName: string;
  tools: MenuTool[];
  rules: MenuRule[];
}

type Action = 'check' | 'list' | 'diff' | 'find' | 'budget' | 'explain' | 'scope' | 'help';

const SGR = /\u001b\[\d+m/g;
const stripSgr = (text: string): string => text.replace(SGR, '');

/** Quoted so that the printed command can be pasted back into the platform's shell. */
export function quote(arg: string, platform: Platform): string {
  const windows = platform === 'win32';
  if ((windows ? /^[\w.,:/\\=-]+$/ : /^[\w.,:/=-]+$/).test(arg)) return arg;
  if (windows) return /["$`]/.test(arg) ? `'${arg.replaceAll("'", "''")}'` : `"${arg}"`;
  return `'${arg.replaceAll("'", "'\\''")}'`;
}

/** Formats an argument list into a copy-pasteable `honor ...` shell command. */
export function formatCommand(args: string[], platform: Platform): string {
  return ['honor', ...args.map((a) => {
    const flag = /^(--[\w-]+=)(.*)$/s.exec(a);
    return flag ? flag[1]! + quote(flag[2]!, platform) : quote(a, platform);
  })].join(' ');
}

/** Builds the CLI argv for a chosen menu action. */
export function buildArgv(action: Exclude<Action, 'scope'>, personal: boolean, value = ''): string[] {
  if (action === 'help') return ['--help'];
  if (action === 'explain') return ['--explain', value];
  const scope = ['--scope', personal ? 'all' : 'repo'];
  if (action === 'check') return ['--check', ...scope];
  if (action === 'list') return ['--list', ...scope];
  if (action === 'budget') return ['--budget', ...scope];
  const flag = action === 'diff' ? '--diff' : '--find';
  // A value that starts with a dash would be parsed as the next flag unless joined with `=`.
  return [...(value.startsWith('-') ? [`${flag}=${value}`] : [flag, value]), ...scope];
}

/**
 * Splits a framed CLI view (`┌ ...` .. `└ ...`) so it can be spliced directly onto an active `@clack/prompts` rail
 * without drawing a duplicate outer frame.
 */
export function splitFramedOutput(out: string): { framed: true; body: string; footer: string } | { framed: false } {
  const lines = out.trimEnd().split('\n');
  if (lines.length < 2) return { framed: false };
  const firstPlain = stripSgr(lines[0]!);
  const lastPlain = stripSgr(lines.at(-1)!);
  if (!/^[┌+] {2}/.test(firstPlain) || !/^[└+] {2}/.test(lastPlain)) return { framed: false };
  const middle = lines.slice(1, -1);
  // `@clack/prompts`'s `outro()` emits its own leading `│` rail line, so avoid doubling it.
  while (middle.length > 0 && /^[│|]\s*$/.test(stripSgr(middle.at(-1)!))) middle.pop();
  const body = middle.join('\n');
  const footer = lastPlain.slice(3);
  return { framed: true, body, footer };
}

export async function runMenuFlow(prompts: MenuPrompts, settings: MenuSettings): Promise<Done> {
  const paint = (code: number, text: string): string => (settings.colour ? `\x1b[${code}m${text}\x1b[0m` : text);
  const bold = (t: string) => paint(1, t);
  const gray = (t: string) => paint(90, t);
  const cyan = (t: string) => paint(36, t);
  const dot = settings.ascii ? '-' : '·';

  const cancelled = (): Done => {
    prompts.cancel('Cancelled');
    return { command: null, out: '', err: '', code: 0 };
  };

  const title = settings.repoName === 'honor'
    ? bold('honor')
    : `${bold('honor')} ${gray(`${dot} ${settings.repoName}`)}`;
  prompts.intro(title);

  let personal = true;
  let lastChoice: Action = 'check';

  while (true) {
    const choice = await prompts.select<Action>({
      message: 'What would you like to inspect?',
      initialValue: lastChoice,
      options: [
        { value: 'check', label: 'Check', hint: 'find lost instructions across tools' },
        { value: 'list', label: 'List', hint: 'every file each tool loads and why' },
        { value: 'diff', label: 'Compare', hint: 'two tools side by side' },
        { value: 'find', label: 'Find', hint: 'trace which tools receive a rule' },
        { value: 'budget', label: 'Budget', hint: 'always-on context size per tool' },
        { value: 'explain', label: 'Explain', hint: 'look up a rule code (e.g. HN201)' },
        {
          value: 'scope',
          label: `Personal files: ${personal ? 'included' : 'repo only'}`,
          hint: `switch to --scope ${personal ? 'repo' : 'all'}`,
        },
        { value: 'help', label: 'Help', hint: 'all CLI flags and exit codes' },
      ],
    });

    if (prompts.isCancel(choice)) return cancelled();

    if (choice === 'scope') {
      personal = !personal;
      lastChoice = 'check';
      continue;
    }

    let args: string[];

    if (choice === 'diff') {
      const first = await prompts.select<string>({
        message: 'First tool to compare',
        options: settings.tools.map((t) => ({ value: t.id, label: t.name, hint: t.id })),
      });
      if (prompts.isCancel(first)) return cancelled();

      const firstName = settings.tools.find((t) => t.id === first)?.name ?? first;
      const second = await prompts.select<string>({
        message: `Compare ${firstName} with`,
        options: settings.tools.filter((t) => t.id !== first).map((t) => ({ value: t.id, label: t.name, hint: t.id })),
      });
      if (prompts.isCancel(second)) return cancelled();

      args = buildArgv('diff', personal, `${first},${second}`);
    } else if (choice === 'find') {
      const query = await prompts.text({
        message: 'Text to search for in instruction files',
        placeholder: 'e.g. conventional commits',
        validate: (value) => {
          const trimmed = (value ?? '').trim();
          if (trimmed === '') return 'Enter the text to look for';
          if (/[\r\n]/.test(trimmed)) return 'Search text must be on one line';
          return undefined;
        },
      });
      if (prompts.isCancel(query)) return cancelled();
      args = buildArgv('find', personal, query.trim());
    } else if (choice === 'explain') {
      const ruleId = await prompts.autocomplete<string>({
        message: 'Which rule would you like explained?',
        placeholder: 'Type a rule code or name (e.g. HN201)...',
        maxItems: 8,
        options: settings.rules.map((r) => ({
          value: r.id,
          label: `${r.id} ${r.name}`,
          hint: r.severity,
        })),
      });
      if (prompts.isCancel(ruleId)) return cancelled();
      args = buildArgv('explain', personal, ruleId);
    } else {
      args = buildArgv(choice, personal);
    }

    const command = formatCommand(args, settings.platform);
    prompts.step(`${gray('$')} ${cyan(command)}`);
    const ran = settings.run(args);
    if (ran.out !== '') {
      const split = splitFramedOutput(ran.out);
      if (split.framed) {
        if (split.body !== '') prompts.message(split.body);
        if (ran.err !== '') prompts.error(ran.err.trimEnd());
        prompts.outro(gray(split.footer));
      } else {
        prompts.message(ran.out.trimEnd());
        if (ran.err !== '') prompts.error(ran.err.trimEnd());
        prompts.outro(gray(command));
      }
    } else {
      if (ran.err !== '') prompts.error(ran.err.trimEnd());
      prompts.outro(gray(command));
    }
    return { command, ...ran };
  }
}
