/** Compares honor with `codex debug prompt-input`, which prints the prompt without calling a model. */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { codex } from '../src/specs/codex.ts';
import { conform, exec } from './run.ts';

const OPEN = '<INSTRUCTIONS>\n';
const CLOSE = '\n</INSTRUCTIONS>';

function instructionsIn(output: string): string {
  const found: string[] = [];
  JSON.parse(output, (_, value) => {
    if (typeof value === 'string' && value.startsWith('# AGENTS.md instructions') && value.includes(OPEN)) {
      found.push(value.slice(value.indexOf(OPEN) + OPEN.length, value.lastIndexOf(CLOSE)));
    }
    return value;
  });
  if (found.length > 1) throw new Error('more than one instruction block');
  return found[0] ?? '';
}

await conform({
  spec: codex,
  parallel: 6,
  installed: 'codex',
  version: async (program) => (await exec(program, ['--version'])).stdout.trim(),
  async actual({ cwd, home, env }, program) {
    const CODEX_HOME = join(home, '.codex');
    mkdirSync(CODEX_HOME, { recursive: true });
    const { stdout } = await exec(program, ['debug', 'prompt-input', 'hi'], {
      cwd, env: { ...env, CODEX_HOME }, maxBuffer: 1 << 26, timeout: 60_000,
    });
    return instructionsIn(stdout);
  },
  expected(loaded) {
    const user = loaded.filter((l) => l.unit.scope === 'user').map((l) => l.text);
    const project = loaded.filter((l) => l.unit.scope !== 'user').map((l) => l.text);
    return [user, project].filter((t) => t.length > 0).map((t) => t.join('\n\n')).join('\n\n--- project-doc ---\n\n');
  },
});
