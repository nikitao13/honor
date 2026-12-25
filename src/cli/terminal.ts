import { emitKeypressEvents } from 'node:readline';
import { type Io, main, needsAscii } from './main.ts';
import { createMenu, type Done } from './menu.ts';

/** Shows the menu until a command has run or the person quits, then prints what it printed. */
export function runMenu(io: Io): Promise<number> {
  const menu = createMenu({
    platform: io.platform,
    ascii: needsAscii(io),
    colour: !io.env.NO_COLOR && io.env.TERM !== 'dumb',
    run: (argv) => {
      let out = '';
      let err = '';
      const code = main(argv, { ...io, out: (t) => (out += t), err: (t) => (err += t) });
      return { out, err, code };
    },
  });
  const { stdin, stdout } = process;

  return new Promise((resolve, reject) => {
    // The other screen of the terminal, so that what was there before is left as it was.
    const draw = () => stdout.write(`\x1b[H\x1b[2J${menu.screen()}`);
    const restore = () => {
      stdin.off('keypress', onKey);
      stdout.off('resize', draw);
      stdin.setRawMode(false);
      // The one command has been chosen, so nothing more is read. A paused pipe can still hold the process open.
      stdin.destroy();
      stdout.write('\x1b[?25h\x1b[?1049l');
    };
    const onKey = (char: string | undefined, key: { name?: string; ctrl?: boolean } | undefined) => {
      let done: Done | null;
      try {
        done = menu.press({ name: key?.name, ctrl: key?.ctrl, char });
        if (done === null) return draw();
      } catch (error) {
        restore();
        return reject(error);
      }
      restore();
      if (done.command !== null) io.out(`$ ${done.command}\n\n`);
      io.out(done.out);
      if (done.err !== '') io.err(done.err);
      resolve(done.code);
    };

    emitKeypressEvents(stdin);
    stdin.setRawMode(true);
    stdin.on('keypress', onKey);
    stdout.on('resize', draw);
    stdin.resume();
    stdout.write('\x1b[?1049h\x1b[?25l');
    draw();
  });
}
