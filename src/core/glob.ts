import picomatch from 'picomatch';

/** picomatch refuses anything longer. */
const MAX_LENGTH = 65_536;
/** Runs of `*` that picomatch's regular expression can handle. Each one more multiplies the time by the length of the path. */
const MAX_RUNS = 2;
/** The same for patterns that only picomatch understands, which would otherwise not be matched at all. */
const MAX_RUNS_SPECIAL = 3;
const MAX_ALTERNATIVES = 1000;

export type PathTest = (path: string) => boolean;

const runs = (pattern: string): number => pattern.match(/\*+/g)?.length ?? 0;

/**
 * Tests paths the way picomatch does with `dot`. Patterns come from the repo being checked, and picomatch turns them into
 * regular expressions that a few stars can keep busy for hours. Null when the pattern cannot be tested in reasonable time.
 */
export function globTest(pattern: string): PathTest | null {
  if (pattern.length > MAX_LENGTH) return null;
  const special = /[()[\]|]/.test(pattern);
  if (runs(pattern) > (special ? MAX_RUNS_SPECIAL : MAX_RUNS)) return linearTest(pattern);
  if (special && repeatsUnclearly(pattern)) return null;
  return picomatch(pattern, { dot: true, windows: false });
}

/** Whether something is repeated that can match one text in several ways, such as `+(a|aa)` or `[a]+[a]+`. */
function repeatsUnclearly(pattern: string): boolean {
  if (/[)\]]\+|\)\*|\([^()]*\+(?!\()/.test(pattern)) return true;
  return [...pattern.matchAll(/[+*]\(([^)]*)/g)].some(([, inside]) => {
    const options = inside!.split('|');
    return /[^\w.\-|/ ]/.test(inside!) || options.some((a, i) => a === '' || options.some((b, j) => i !== j && b.startsWith(a)));
  });
}

/** Without regular expressions, so no pattern is slow. Null when it holds more than text, `*`, `**`, `?` and lists in braces. */
export function linearTest(pattern: string): PathTest | null {
  // Unlike other patterns that end this way, picomatch wants something after the dot here.
  if (pattern === '**/*.*') return linearTest('**/*.?*');
  // The last three are ones that picomatch reads in ways of its own.
  if (/[()[\]|\\"!]|\.\.|^\.\/|\{[^{}]*\{|\*{3}|\*\*\{|\}\*\*/.test(pattern)) return null;
  const all = alternatives(pattern);
  if (all === null) return null;
  // As in picomatch, `a/**` matches `a` itself, but `a*/**` only what is below it.
  const onlyBelow = /(?:(?:^|\/)\*|[^*/]\*+)(?:\/\*\*)+$/.test(pattern);
  const tests = all.map((one) => one.split('/').map((part) => (isGlobstar(part) ? null : (name: string) => matchName(part, name))));
  return (path) => {
    const parts = path.split('/');
    return tests.some((wanted) => matchParts(wanted, parts, onlyBelow));
  };
}

/** What a pattern with lists in braces stands for. Null when braces mean something else, or there are too many. */
function alternatives(pattern: string): string[] | null {
  let out = [''];
  let at = 0;
  for (const { 0: whole, 1: inside, index } of pattern.matchAll(/\{([^{}]*)\}/g)) {
    const options = inside!.split(',');
    if (options.length < 2 || out.length * options.length > MAX_ALTERNATIVES) return null;
    const before = pattern.slice(at, index);
    if (/[{}]/.test(before)) return null;
    out = out.flatMap((start) => options.map((option) => start + before + option));
    at = index + whole.length;
  }
  const rest = pattern.slice(at);
  return /[{}]/.test(rest) ? null : out.map((start) => start + rest);
}

const isGlobstar = (part: string): boolean => /^\*{2,}$/.test(part);

/**
 * Whether the parts of a path are the wanted ones, where null stands for any number of them. On a mismatch only the last
 * star has to give way, both for folders and for characters, so nothing is tried twice.
 */
export function matchParts(wanted: (PathTest | null)[], parts: string[], onlyBelow = false): boolean {
  let [w, p, star, from] = [0, 0, -1, 0];
  while (p < parts.length) {
    const test = wanted[w];
    if (test === null) {
      star = w++;
      from = p;
    } else if (test?.(parts[p]!)) {
      w++;
      p++;
    } else if (star >= 0) {
      w = star + 1;
      p = ++from;
    } else {
      return false;
    }
  }
  if (onlyBelow && w > 0 && w < wanted.length && wanted[w - 1] !== null) return false;
  while (wanted[w] === null) w++;
  return w === wanted.length;
}

function matchName(wanted: string, name: string): boolean {
  let [w, n, star, from] = [0, 0, -1, 0];
  while (n < name.length) {
    if (wanted[w] === '*') {
      star = w++;
      from = n;
    } else if (w < wanted.length && (wanted[w] === '?' || wanted[w] === name[n])) {
      w++;
      n++;
    } else if (star >= 0) {
      w = star + 1;
      n = ++from;
    } else {
      return false;
    }
  }
  while (wanted[w] === '*') w++;
  return w === wanted.length;
}
