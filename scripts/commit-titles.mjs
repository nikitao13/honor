// The one set of rules for commit and pull request titles, used by CI and by the pre-push hook.
//   node scripts/commit-titles.mjs --title "fix: something"      checks one title
//   node scripts/commit-titles.mjs --range <old>..<new>          checks the titles of those commits
//   node scripts/commit-titles.mjs --pre-push                    reads git's pre-push lines from stdin
// A title is `feat|fix|chore|test: <what changed>`, all in lower case. That also rules out
// "Merge pull request #..." titles.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PROTECTED_REF = 'refs/heads/main';
const ZERO = /^0+$/;

/** Returns what is wrong with a title, or null when it follows the convention. */
export function titleProblem(title) {
  if (/[\r\n]/.test(title)) return 'must be a single line';
  if (title !== title.trim()) return 'must not start or end with spaces';
  if (!/^(feat|fix|chore|test): \S/.test(title)) return 'must start with "feat: ", "fix: ", "chore: " or "test: " followed by what changed (no scope such as "fix(x):", no "!")';
  if (title !== title.toLowerCase()) return 'must be all lower case';
  return null;
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

function commitsIn(revs, tip) {
  const lines = (...args) => git('log', '--format=%h%x09%s', ...args).split('\n').filter(Boolean);
  try {
    return lines(...revs);
  } catch {
    // An old end that this clone does not have (a force push, a shallow clone): check the new end only.
    return lines('-1', tip);
  }
}

// What a push to main adds. A first push has no old end, so it is every commit no remote branch has yet.
function pushedRevs(localSha, remoteSha) {
  return ZERO.test(remoteSha) ? [localSha, '--not', '--remotes'] : [`${remoteSha}..${localSha}`];
}

/** Returns one message per commit or title that breaks the rules. */
export function problemsIn(items) {
  return items.flatMap(({ label, title }) => {
    const problem = titleProblem(title);
    return problem ? [`${label}: "${title}" ${problem}`] : [];
  });
}

function checkCommits(revs, tip) {
  const items = commitsIn(revs, tip).map((line) => {
    const [hash, ...rest] = line.split('\t');
    return { label: hash, title: rest.join('\t') };
  });
  return problemsIn(items);
}

function prePush(input) {
  const problems = [];
  for (const line of input.split('\n').filter(Boolean)) {
    const [, localSha, remoteRef, remoteSha] = line.split(' ');
    // Branches are left alone: a squash merge replaces their commit titles with the pull request title.
    if (remoteRef !== PROTECTED_REF || ZERO.test(localSha)) continue;
    problems.push(...checkCommits(pushedRevs(localSha, remoteSha), localSha));
  }
  return problems;
}

function main(argv) {
  const [mode, value] = argv;
  let problems;
  if (mode === '--title' && value !== undefined) problems = problemsIn([{ label: 'title', title: value }]);
  else if (mode === '--range' && value !== undefined) problems = checkCommits([value], value.split('..').pop());
  else if (mode === '--pre-push') problems = prePush(readFileSync(0, 'utf8'));
  else {
    console.error('usage: commit-titles.mjs --title <title> | --range <old>..<new> | --pre-push');
    return 2;
  }
  if (problems.length === 0) return 0;
  console.error(problems.join('\n'));
  console.error('\nTitles look like "fix: correct import offsets": feat, fix, chore or test, a colon, then what changed, all in lower case.');
  if (mode === '--pre-push') console.error('Fix the commits (git commit --amend, or git rebase) or, only if you must, push with --no-verify.');
  return 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exitCode = main(process.argv.slice(2));
