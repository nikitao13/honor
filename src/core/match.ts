import ignore from 'ignore';
import { matchParts, type PathTest } from './glob.ts';

/** Tests a path, with a slash at the end for a folder. */
export interface IgnoreRules {
  test: (path: string) => { ignored: boolean; unignored: boolean };
}

/** Globstars that the library's regular expressions can handle. Each one more multiplies the time by the depth of the path. */
const MAX_GLOBSTARS = 2;

/** Reads patterns as .gitignore does. They come from the repo being checked, so none may keep a regular expression busy for long. */
export function gitignoreRules(patterns: string | string[], ignorecase = true): IgnoreRules {
  const lines = typeof patterns === 'string' ? patterns.split(/\r?\n/) : patterns;
  const slow = lines.some((line) => (line.match(/\*{2,}/g)?.length ?? 0) > MAX_GLOBSTARS);
  return slow ? linearGitignore(lines, ignorecase) : ignore({ ignorecase }).add(patterns);
}

interface Rule {
  negative: boolean;
  onlyFolders: boolean;
  wanted: (PathTest | null)[];
}

/**
 * Gives what the library gives, but goes through the folders of a pattern by itself and leaves only single names to the
 * library. A slash inside `[...]` is the one difference: here it ends the name, so such a pattern matches nothing.
 */
export function linearGitignore(lines: string[], ignorecase = true): IgnoreRules {
  const rules = lines.flatMap((line) => ruleOf(line, ignorecase) ?? []).reverse();
  const known = new Map<string, ReturnType<IgnoreRules['test']>>();
  const test: IgnoreRules['test'] = (path) => {
    let answer = known.get(path);
    if (answer) return answer;
    const isFolder = path.endsWith('/');
    const parts = (isFolder ? path.slice(0, -1) : path).split('/');
    // Nothing can bring back what is in an ignored folder. Otherwise the last pattern that matches decides.
    if (parts.length > 1) answer = test(`${parts.slice(0, -1).join('/')}/`);
    if (!answer?.ignored) {
      const rule = rules.find(({ onlyFolders, wanted }) => (isFolder || !onlyFolders) && matchParts(wanted, parts));
      answer = { ignored: rule?.negative === false, unignored: rule?.negative === true };
    }
    known.set(path, answer);
    return answer;
  };
  return { test };
}

function ruleOf(line: string, ignorecase: boolean): Rule | null {
  if (line.startsWith('#')) return null;
  const negative = line.startsWith('!');
  const body = withoutSpaces(line.slice(negative ? 1 : 0).replace(/\r?\n?$/, ''));
  if (body === '' || endsEscaped(body)) return null;
  const onlyFolders = body.endsWith('/');
  const names = (onlyFolders ? body.slice(0, -1) : body).split('/');
  // Without a slash at the start or in the middle, a pattern matches at any depth.
  if (names.length === 1) names.unshift('**');
  else if (names[0] === '') names.shift();
  const wanted = names.map((name) => (/^\*{2,}$/.test(name) ? null : nameTest(name, ignorecase)));
  // At the end `**` stands for what is in a folder, and not for the folder too.
  if (wanted.at(-1) === null) wanted.push(() => true);
  return { negative, onlyFolders, wanted };
}

function nameTest(name: string, ignorecase: boolean): PathTest {
  if (name === '') return () => false;
  // The slash at the end keeps the library from trimming spaces.
  const rules = ignore({ ignorecase }).add(`/${name}/`);
  return (part) => rules.ignores(`${part}/`);
}

/** Whether the text ends in a backslash that is not escaped itself. */
function endsEscaped(text: string): boolean {
  let slashes = 0;
  while (text[text.length - 1 - slashes] === '\\') slashes++;
  return slashes % 2 === 1;
}

/** Spaces at the end do not count, unless there is a backslash before them. */
function withoutSpaces(text: string): string {
  let end = text.length;
  while (text[end - 1] === ' ') end--;
  return text.slice(0, end < text.length && endsEscaped(text.slice(0, end)) ? end + 1 : end);
}

/**
 * Tests paths, given relative to the folder the patterns start from, as .gitignore does. With `anchored`, a pattern
 * without a slash matches only files directly in that folder, where .gitignore looks for it at any depth.
 */
export function patternTest(patterns: string[], { anchored = false, ignorecase = true } = {}): (path: string) => boolean {
  const all = gitignoreRules(patterns, ignorecase);
  if (!anchored) return (path) => all.test(path).ignored;
  const deep = gitignoreRules(patterns.filter((p) => p.includes('/')).map((p) => p.replace(/^[^/!]+\/$/, '/$&')), ignorecase);
  return (path) => (path.includes('/') ? deep : all).test(path).ignored;
}
