import { execFileSync, type StdioOptions } from 'node:child_process';

/** Runs npm and returns what it prints. On Windows npm is a script, which only a shell can start. */
export function npm(args: string[], stdio: StdioOptions = 'pipe'): string {
  if (process.platform !== 'win32') return execFileSync('npm', args, { encoding: 'utf8', stdio }) ?? '';
  const bad = args.find((arg) => /["%\r\n]/.test(arg));
  if (bad !== undefined) throw new Error(`cannot pass ${JSON.stringify(bad)} to npm`);
  return execFileSync(['npm', ...args.map((arg) => `"${arg}"`)].join(' '), { encoding: 'utf8', stdio, shell: true }) ?? '';
}
