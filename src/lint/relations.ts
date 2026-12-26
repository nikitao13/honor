import { basename, isOutside, join, parent } from '../core/paths.ts';
import { frontmatterEnd } from '../core/frontmatter.ts';
import { compile } from '../core/compile.ts';
import { siblings } from '../specs/index.ts';
import { explain } from '../views/compile.ts';
import { factsOf, linkAsText, onDisk, refsIn, slotOf, textAt } from './read.ts';
import type { Finding, Repo, Run } from './types.ts';

const STALE_COPY = 0.6;

/** HN401 to HN406: files that hide, repeat or replace each other, or cannot be opened. */
export const relations = (repo: Repo): Finding[] =>
  [...repo.runs.flatMap(lostToSibling), ...separateFiles(repo), ...brokenLinks(repo), ...linksAsText(repo), ...tooDeep(repo), ...neverLoaded(repo), ...linkedRules(repo), ...changedByPersonalFiles(repo)];

function lostToSibling({ spec, launchDir, result }: Run): Finding[] {
  return result.units.flatMap((unit): Finding[] => {
    const { code, params, facts } = unit.reason;
    const base = { tool: spec.id, line: null, launchDir, facts: factsOf(spec, facts), loss: true } as const;
    if (code === 'blank-shadow') {
      const winner = String(params.winner);
      return [{
        ...base, rule: 'HN401', path: winner, key: `${winner}:${unit.path}`,
        message: `this file is blank, and it hides ${unit.path}`, next: 'delete it or fill it in',
      }];
    }
    if (code !== 'unreadable') return [];
    // The files it takes down with it have their own reason; they belong to this finding.
    const all = result.units.some((u) => u.reason.code === 'sibling-unreadable' && u.reason.params.cause === unit.path);
    return [{
      ...base, rule: 'HN405', path: unit.path, key: `${unit.path}:${all}`,
      message: all ? `cannot be read, so ${spec.name} loads no project files at all` : 'cannot be read, so it is skipped', next: 'fix its permissions',
    }];
  });
}

function separateFiles(repo: Repo): Finding[] {
  if (repo.specs.length < 2) return [];
  const { fs } = repo.env;
  const files = new Set(repo.index.files);
  const [first, second] = siblings;
  return repo.index.dirs.flatMap((dir): Finding[] => {
    const at = (name: string) => (dir === '.' ? name : `${dir}/${name}`);
    const pairs: { one: string; other: string; copiesOnly: boolean; mdc: boolean }[] = [
      { one: at(first), other: at(second), copiesOnly: false, mdc: false },
      { one: at('AGENTS.override.md'), other: at('AGENTS.md'), copiesOnly: false, mdc: false },
      { one: at('.claude/CLAUDE.md'), other: at('CLAUDE.md'), copiesOnly: false, mdc: false },
      ...repo.index.files.filter((f) => f.startsWith(at('.cursor/rules/')) && f.endsWith('.mdc') && !f.slice(at('.cursor/rules/').length).includes('/'))
        .map((f) => ({ one: f, other: at('AGENTS.md'), copiesOnly: true, mdc: true })),
    ];
    return pairs.flatMap(({ one, other, copiesOnly, mdc }): Finding[] => {
      if (!files.has(one) || !files.has(other)) return [];
      const [a, b] = [join(repo.root, one), join(repo.root, other)];
      const [rawA, textB] = [textAt(repo, a), textAt(repo, b)];
      if (rawA === null || textB === null || fs.realpath(a) === fs.realpath(b)) return [];
      if (linkAsText(repo, a) !== null || linkAsText(repo, b) !== null) return []; // HN403 says it better
      const textA = mdc ? rawA.slice(frontmatterEnd(rawA)) : rawA;
      const [linesA, linesB] = [linesOf(textA), linesOf(textB)];
      if (linesA.length === 0 || linesB.length === 0 || linesA.join('\n') === linesB.join('\n')) return [];
      if (refsIn(repo, a).some((r) => r.to === b) || refsIn(repo, b).some((r) => r.to === a)) return [];
      const shared = sharedLines(linesA, linesB);
      if (copiesOnly && shared < STALE_COPY) return [];
      const base = { rule: 'HN402' as const, tool: null, path: one, line: null, launchDir: '.', facts: [] };
      return [shared >= STALE_COPY
        ? { ...base, severity: 'warning', message: `${Math.floor(shared * 100)}% the same as ${other}: probably a copy that is out of date`, next: `make one import or link to the other` }
        : { ...base, message: `differs from ${other}, and neither imports the other`, next: 'import one from the other if both should apply' }];
    });
  });
}

const linesOf = (text: string): string[] => text.split('\n').map((line) => line.trim()).filter(Boolean);

/** Part of the lines in both files that appear in both, from 0 to 1. */
function sharedLines(a: string[], b: string[]): number {
  const left = new Map<string, number>();
  for (const line of a) left.set(line, (left.get(line) ?? 0) + 1);
  let shared = 0;
  for (const line of b) {
    const n = left.get(line) ?? 0;
    if (n > 0) shared++;
    left.set(line, n - 1);
  }
  return (2 * shared) / (a.length + b.length);
}

/** Only links that a tool would have loaded something from, given its settings and the files beside them. */
function brokenLinks(repo: Repo): Finding[] {
  if (repo.index.brokenLinks.length === 0) return [];
  return repo.specs.flatMap((spec) => {
    const absent = [...new Set(repo.runs.filter((run) => run.spec === spec).flatMap((run) => run.trace.absent))];
    const wanted = repo.index.brokenLinks.filter((link) => {
      const path = join(repo.root, link);
      return absent.some((tried) => tried === path || tried.startsWith(`${path}/`));
    });
    return wanted.map((path): Finding => ({
      rule: 'HN403', tool: spec.id, path, line: null, launchDir: '.', facts: factsOf(spec, [spec.brokenLinkFact]), loss: true,
      message: 'this link points at nothing, so no instructions load from it', next: 'fix the link or delete it',
    }));
  });
}

function linksAsText(repo: Repo): Finding[] {
  const known = new Map<string, string | null>();
  return repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    if (unit.status === 'DROPPED' || unit.outsideRepo || unit.reason.code === 'remote-url') return [];
    if (!known.has(unit.path)) known.set(unit.path, linkAsText(repo, onDisk(repo, run, unit.path)));
    const text = known.get(unit.path);
    return text ? [{
      rule: 'HN403', tool: run.spec.id, path: unit.path, line: null, launchDir: '.', facts: factsOf(run.spec, unit.reason.facts), loss: true,
      message: `this link was checked out as a text file, so all that loads from it is the text ${text}`,
      next: 'run git config core.symlinks true and check the file out again, or import the other file instead of linking to it',
    }] : [];
  }));
}

function tooDeep(repo: Repo): Finding[] {
  return repo.runs.flatMap(({ spec, trace }) => [...new Set(trace.tooDeep)].map((path): Finding => ({
    rule: 'HN405', tool: spec.id, path, line: null, key: `${path}:deep`, launchDir: '.', facts: [], severity: 'warning',
    message: 'lists or quotes in it nest too deeply for honor to parse, so what it says about imports and comments here may be wrong',
    next: 'nest them less deeply',
  })));
}

/**
 * Files that a tool leaves out wherever it is started, because a file elsewhere in the repo switches them off. One with
 * its counterpart beside it is left to HN402, and one that personal files switch off to HN404.
 */
function neverLoaded(repo: Repo): Finding[] {
  const { fs } = repo.env;
  const [counterpart] = siblings;
  return repo.specs.flatMap((spec) => {
    const runs = repo.runs.filter((run) => run.spec === spec);
    const reached = new Set(runs.flatMap((run) => run.result.units.filter((u) => u.status !== 'DROPPED').map((u) => onDisk(repo, run, u.path))));
    const skipped = runs.flatMap((run) => run.result.units.filter((u) => u.reason.code === 'other-file-present' && !u.outsideRepo).map((unit) => ({ run, unit })));
    if (skipped.length === 0) return [];
    const real = new Set([...reached].map((path) => (fs.stat(path) === 'file' ? fs.realpath(path) : path)));
    return skipped.flatMap(({ run, unit }): Finding[] => {
      const path = onDisk(repo, run, unit.path);
      const beside = join(parent(path)!, counterpart);
      if (real.has(fs.realpath(path)) || reached.has(beside) || !textAt(repo, path)?.trim()) return [];
      const winner = run.result.units.find((u) => u.path === unit.reason.params.winner);
      if (!winner || winner.outsideRepo || slotOf(spec, winner)?.scope === 'local') return [];
      return [{
        rule: 'HN406', tool: spec.id, path: unit.path, line: null, launchDir: run.launchDir, facts: factsOf(spec, unit.reason.facts), loss: true,
        message: `${spec.name} does not load this file, because ${winner.path} exists`,
        next: `add ${join(parent(`/${unit.path}`)!, counterpart).slice(1)} with the line @${basename(unit.path)}`,
      }];
    });
  });
}

/** Rules that are links out of the folder a tool is started in. */
function linkedRules(repo: Repo): Finding[] {
  return repo.specs.flatMap((spec) => {
    const runs = repo.runs.filter((run) => run.spec === spec);
    const reached = new Set(runs.flatMap((run) => run.result.units.filter((u) => u.status !== 'DROPPED').map((u) => u.path)));
    return runs.flatMap(({ launchDir, result }) => result.units.flatMap((unit): Finding[] => {
      const { code, params, facts } = unit.reason;
      const base = { tool: spec.id, path: unit.path, line: null, launchDir, facts: factsOf(spec, facts) } as const;
      if (code === 'linked-outside') {
        // From another folder the link may stay inside, and there the rule loads.
        return reached.has(unit.path) ? [] : [{
          ...base, rule: 'HN406', loss: true, message: `${spec.name} does not load this rule, because it links to ${params.to}, outside the ${params.because === 'repo' ? 'repo' : 'launch folder'}`,
          next: 'put the file itself here, or link to one inside the folder',
        }];
      }
      if (code !== 'needs-approval' || unit.importedFrom) return [];
      if (isOutside(String(params.to)) || String(params.to).startsWith('~/')) {
        return [{
          ...base, rule: 'HN204', severity: 'warning', message: `links to ${params.to}, outside the repo: it waits for approval, and other machines may not have it`,
          next: 'put the file itself here',
        }];
      }
      return [{ ...base, rule: 'HN204', message: `links to ${params.to}, outside the launch folder, so it waits for approval`, next: `approve it once in ${spec.name}, or start at the repo root` }];
    }));
  });
}

/** Compares with what the repo alone would load, so every way of changing it is found. */
function changedByPersonalFiles(repo: Repo): Finding[] {
  if (repo.scope === 'repo') return [];
  return repo.runs.flatMap(({ spec, scenario, launchDir, result }): Finding[] => {
    const lost = result.units.filter((u) => u.reason.kind === 'by-design' && u.reason.code !== 'already-loaded' && u.reason.code !== 'same-text' && !u.outsideRepo);
    if (lost.length === 0) return [];
    const alone = compile(repo.env, spec, { ...scenario, scope: 'repo' }, undefined, repo.shared);
    const loads = new Set(alone.units.filter((u) => u.status === 'LOADED' || u.status === 'TRUNCATED').map((u) => u.path));
    return lost.filter((unit) => loads.has(unit.path)).map((unit) => ({
      rule: 'HN404', tool: spec.id, path: unit.path, line: null, key: `${spec.id}:${unit.path}`, launchDir, facts: factsOf(spec, unit.reason.facts),
      message: `loads for others but not for you: ${explain(unit, spec.name)!.replace(/^by design: /, '')}`,
      next: 'check that you meant this; other people get different instructions',
    }));
  });
}
