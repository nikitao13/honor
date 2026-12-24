import ignore from 'ignore';
import { patternEntries, readFrontmatter } from '../core/frontmatter.ts';
import { factsOf, onDisk, slotOf, textAt } from './read.ts';
import type { Slot } from '../core/types.ts';
import type { Finding, Repo, Run } from './types.ts';

/** Paths are matched without a leading `./`, and files above the folder never match. */
const NEVER = /^(?:\.\.?(?:\/|$)|[A-Za-z]:)/;

/** HN301 to HN304: rules that load at the wrong time because of their frontmatter, and listed files that do not exist. */
export function patterns(repo: Repo): Finding[] {
  const done = new Set<string>();
  const unscoped = repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    const slot = slotOf(run.spec, unit);
    if (!slot?.unscoped || unit.status === 'DROPPED' || unit.outsideRepo || unit.scope === 'user' || done.has(`${run.spec.id}\n${unit.path}\nu`)) return [];
    done.add(`${run.spec.id}\n${unit.path}\nu`);
    return ignoredKeys(repo, run, unit.path, slot.unscoped);
  }));
  const inRules = repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    const { spec } = run;
    const slot = slotOf(spec, unit);
    if (!slot?.patterns || !slot.folder || unit.status === 'DROPPED' || unit.outsideRepo || unit.scope === 'user') return [];
    const inside = `/${unit.path}`.lastIndexOf(`/${slot.folder.path}/`);
    if (inside < 0 || done.has(`${spec.id}\n${unit.path}`)) return [];
    done.add(`${spec.id}\n${unit.path}`);
    return inRule(repo, run, unit.path, inside === 0 ? '' : unit.path.slice(0, inside - 1));
  }));
  return [...listed(repo), ...inRules, ...unscoped];
}

/** Files and patterns listed in config that lead nowhere. */
function listed(repo: Repo): Finding[] {
  const all = repo.runs.flatMap(({ spec, launchDir, trace }) => trace.listed.map((item) => (
    { ...item, spec, launchDir, key: JSON.stringify([spec.id, item.config, item.entry]) })));
  // A pattern that finds something from any folder does its job.
  const alive = new Set(all.filter((item) => item.found).map((item) => item.key));
  return all.flatMap(({ entry, config, fromUser, path, facts, spec, launchDir, key }): Finding[] => {
    const about = { rule: 'HN301', tool: spec.id, line: null, key, launchDir, facts: factsOf(spec, facts) } as const;
    if (path !== null) {
      return [{ ...about, path, loss: true, message: `listed in the ${spec.name} config, but it does not exist`, next: 'create the file or remove the entry' }];
    }
    // Personal config serves many repos, so its patterns need not match in this one.
    if (alive.has(key) || fromUser) return [];
    return [{ ...about, path: config, message: `${entry} matches no files`, next: 'fix the pattern or delete it' }];
  });
}

/** A rule that is written to be scoped, in a tool that only strips the frontmatter. */
function ignoredKeys(repo: Repo, run: Run, path: string, { keys, fact }: NonNullable<Slot['unscoped']>): Finding[] {
  const text = textAt(repo, onDisk(repo, run, path));
  if (text === null) return [];
  const { fields } = readFrontmatter(text);
  const used = keys.filter((key) => Object.hasOwn(fields, key) && fields[key] !== null && fields[key] !== '' && fields[key] !== true);
  if (used.length === 0) return [];
  const at = text.split('\n').findIndex((line, i) => i > 0 && line.startsWith(`${used[0]}:`));
  const { spec } = run;
  return [{
    rule: 'HN307', tool: spec.id, path, line: at < 0 ? 1 : at + 1, launchDir: '.', facts: factsOf(spec, [fact]),
    message: `${spec.name} removes ${used.join(' and ')} from the frontmatter and loads this rule in every session`,
    next: 'the scoping has no effect here; keep the rule short, or move what is only for some files into a nested AGENTS.md',
  }];
}

function inRule(repo: Repo, run: Run, path: string, base: string): Finding[] {
  const { spec } = run;
  const { key, lookalikes, fact, gate } = spec.slots.find((s) => s.patterns)!.patterns!;
  const text = textAt(repo, onDisk(repo, run, path));
  if (text === null) return [];
  const head = text.split('\n');
  const lineOf = (wanted: string): number => {
    const at = head.findIndex((line, i) => i > 0 && line.includes(wanted));
    return at < 0 ? 1 : at + 1;
  };
  const about = { tool: spec.id, path, launchDir: '.', facts: factsOf(spec, [fact]) };

  const { state, fields } = readFrontmatter(text);
  const never = gate ? `so this rule is never added by itself` : null;
  if (state === 'bad') {
    return [{
      ...about, rule: 'HN302', line: 1, message: `the frontmatter cannot be parsed, ${never ?? `so ${spec.name} always loads this rule`}`,
      next: 'fix the YAML between the --- lines',
    }];
  }
  if (gate && fields[gate.key] === true) {
    return !Object.hasOwn(fields, key) || patternEntries(fields[key]).length === 0 ? [] : [{
      ...about, rule: 'HN306', line: lineOf(`${key}:`), facts: factsOf(spec, [gate.fact]),
      message: `${gate.key} is true, so ${spec.name} loads this rule for every request and ignores ${key}`,
      next: `set ${gate.key} to false to limit it to ${key}, or delete ${key}`,
    }];
  }
  if (!Object.hasOwn(fields, key) || (gate && patternEntries(fields[key]).length === 0)) {
    const used = lookalikes.find((name) => ![undefined, null, '', true].includes(fields[name] as string));
    if (used !== undefined) {
      return [{ ...about, rule: 'HN303', line: lineOf(`${used}:`), message: `${spec.name} ignores ${used}, ${never ?? 'so it always loads this rule'}`, next: `use ${key} instead` }];
    }
    const described = gate && typeof fields[gate.descriptionKey] === 'string' && (fields[gate.descriptionKey] as string).trim() !== '';
    if (!gate || described) return gate ? [{
      ...about, rule: 'HN305', line: 1, severity: 'info', facts: factsOf(spec, [gate.fact]),
      message: `only the model's reading of its description decides whether ${spec.name} uses this rule`,
      next: `add ${key}, or set ${gate.key} to true if it must always apply`,
    }] : [];
    return [{
      ...about, rule: 'HN305', line: 1, facts: factsOf(spec, [gate.fact]),
      message: `no ${gate.key}, ${key} or ${gate.descriptionKey}, so ${spec.name} uses this rule only when someone @-mentions it`,
      next: `set ${gate.key} to true, or add ${key}`,
    }];
  }

  const files = repo.index.files.filter((f) => base === '' || f.startsWith(`${base}/`)).map((f) => (base === '' ? f : f.slice(base.length + 1)));
  const lower = files.map((f) => f.toLowerCase());
  return patternEntries(fields[key]).flatMap(({ raw, expanded }): Finding[] => {
    const at = { ...about, line: lineOf(raw), key: `${path}:${raw}` };
    if (expanded.length > 0 && expanded.every((p) => NEVER.test(p))) {
      return [{ ...at, rule: 'HN304', message: `${raw} can never match in ${spec.name}`, next: `write it relative to ${base || 'the repo root'}, without ./ or ../` }];
    }
    if (expanded.length === 0 || /^[!#]/.test(raw)) return [];
    const matcher = ignore({ ignorecase: true }).add(expanded);
    const mayMatch = expanded.map(quickTest);
    return files.some((f, i) => mayMatch.some((test) => test(lower[i]!)) && matcher.ignores(f)) ? [] : [{ ...at, rule: 'HN301', message: `${raw} matches no files`, next: 'fix the pattern or delete it' }];
  });
}

/**
 * A cheap test on lower-case paths that is never false for a file the pattern matches. Matching properly is slow, and a
 * pattern that matches nothing is compared with every file.
 */
export function quickTest(pattern: string): (path: string) => boolean {
  const parts = pattern.toLowerCase().replace(/\/$/, '').split('/');
  // With a slash at the start or in the middle, a pattern starts at the top folder. Otherwise it matches at any depth.
  const fixed = parts.length > 1;
  if (parts[0] === '') parts.shift();
  const special = parts.findIndex((part) => /[*?[\]\\!#\s]/.test(part));
  const literal = (special < 0 ? parts : parts.slice(0, special)).join('/');
  if (literal === '') return () => true;
  return fixed ? (path) => path === literal || path.startsWith(`${literal}/`) : (path) => `/${path}/`.includes(`/${literal}/`);
}
