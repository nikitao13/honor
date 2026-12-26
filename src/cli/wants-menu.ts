/** Only a bare `honor` with a person at both ends opens the menu, so hooks, CI and pipes never wait. */
export function wantsMenu(at: { args: number; stdin: boolean; stdout: boolean; env: Record<string, string | undefined> }): boolean {
  const ci = at.env.CI !== undefined && !['', '0', 'false'].includes(at.env.CI);
  return at.args === 0 && at.stdin && at.stdout && !ci;
}
