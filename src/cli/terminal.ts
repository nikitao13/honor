/**
 * Lazy-loaded `@clack/prompts` terminal entrypoint for the interactive `honor` menu.
 * Loaded via dynamic `import('./terminal.ts')` only when `wantsMenu()` is true, so non-interactive
 * CLI commands, CI runs, hooks and pipes never load `@clack/prompts`.
 */
import { autocomplete, cancel, intro, isCancel, log, type Option, outro, select, text } from '@clack/prompts';
import type { Io } from './main.ts';
import { type MenuRule, type MenuTool, type PromptOption, runMenuFlow } from './menu.ts';

export interface RunMenuDeps {
  main(argv: string[], io: Io): number;
  ascii: boolean;
  repoName: string;
  tools: MenuTool[];
  rules: MenuRule[];
}

const toOptions = <T extends string>(options: PromptOption<T>[]): Option<T>[] =>
  options.map((o) => (o.hint === undefined ? { value: o.value, label: o.label } : { value: o.value, label: o.label, hint: o.hint }) as Option<T>);

export async function runMenu(io: Io, deps: RunMenuDeps): Promise<number> {
  const colour = !io.env.NO_COLOR && io.env.TERM !== 'dumb';
  const done = await runMenuFlow(
    {
      intro: (title) => intro(title),
      step: (message) => log.step(message),
      // Framed view lines already carry their own Clack rail (`│`, `◆`, `◇`), so emit directly; plain text gets Clack's rail.
      message: (text) => {
        const plain = text.replace(/\u001b\[\d+m/g, '');
        if (/^[│|◆◇*o]/m.test(plain)) io.out(`${text}\n`);
        else log.message(text);
      },
      error: (text) => log.error(text),
      outro: (message) => outro(message),
      cancel: (message) => cancel(message),
      select: (opts) =>
        select({
          message: opts.message,
          options: toOptions(opts.options),
          ...(opts.initialValue !== undefined && { initialValue: opts.initialValue }),
          ...(opts.maxItems !== undefined && { maxItems: opts.maxItems }),
        }),
      autocomplete: (opts) =>
        autocomplete({
          message: opts.message,
          options: toOptions(opts.options),
          ...(opts.placeholder !== undefined && { placeholder: opts.placeholder }),
          ...(opts.maxItems !== undefined && { maxItems: opts.maxItems }),
        }),
      text: (opts) =>
        text({
          message: opts.message,
          ...(opts.placeholder !== undefined && { placeholder: opts.placeholder }),
          ...(opts.validate !== undefined && { validate: opts.validate }),
        }),
      isCancel,
    },
    {
      platform: io.platform,
      ascii: deps.ascii,
      colour,
      repoName: deps.repoName,
      tools: deps.tools,
      rules: deps.rules,
      run: (argv) => {
        let out = '';
        let err = '';
        const code = deps.main(argv, { ...io, out: (t) => (out += t), err: (t) => (err += t) });
        return { out, err, code };
      },
    },
  );

  return done.code;
}
