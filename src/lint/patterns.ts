import { frontmatterEnd, patternEntries, readFrontmatter } from '../core/frontmatter.ts';
import { patternTest } from '../core/match.ts';
import { factsOf, onDisk, slotOf, textAt } from './read.ts';
import type { Slot } from '../core/types.ts';
import type { Finding, Repo, Run } from './types.ts';

/** Paths are matched without a leading `./`, and files above the folder never match. */
const NEVER = /^(?:\.\.?(?:\/|$)|[A-Za-z]:)/;

/** HN301 to HN304: rules that load at the wrong time because of their frontmatter, and listed files that do not exist. */
export function patterns(repo: Repo): Finding[] {
  const done = new Set<string>();
  const inRules = repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    const { spec } = run;
    const slot = slotOf(spec, unit);
    if (!slot?.patterns || !slot.folder || unit.status === 'DROPPED' || unit.outsideRepo || unit.scope === 'user') return [];
    const inside = `/${unit.path}`.lastIndexOf(`/${slot.folder.path}/`);
    if (inside < 0 || done.has(`${spec.id}\n${unit.path}`)) return [];
    done.add(`${spec.id}\n${unit.path}`);
    return inRule(repo, run, slot, unit.path, inside === 0 ? '' : unit.path.slice(0, inside - 1));
  }));
  return [...listed(repo), ...inRules, ...triggers(repo)];
}

/** Rules that never load, or that the model knows too little about, because of the key that says when they load. */
function triggers(repo: Repo): Finding[] {
  const done = new Set<string>();
  return repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    const { spec } = run;
    const trigger = slotOf(spec, unit)?.trigger;
    const { code } = unit.reason;
    if (!trigger || unit.importedFrom || !['no-trigger', 'never-attached', 'agent-decides'].includes(code)) return [];
    if (done.has(`${spec.id}\n${unit.path}`)) return [];
    done.add(`${spec.id}\n${unit.path}`);
    const text = textAt(repo, onDisk(repo, run, unit.path));
    if (text === null) return [];
    const { key, values, descriptionKey, textOnly, lookalikes } = trigger;
    const { state, fields } = readFrontmatter(text, true);
    const { ofKey } = linesIn(text, key);
    const always = Object.keys(values).find((value) => values[value] === 'always')!;
    const about = { tool: spec.id, path: unit.path, launchDir: '.', facts: factsOf(spec, unit.reason.facts) };
    const add = `add ${key}: ${always} between --- lines at the top, or another trigger`;
    if (code === 'agent-decides') {
      const described = ![undefined, null, ''].includes(fields[descriptionKey] as string);
      return described ? [] : [{
        ...about, rule: 'HN305', line: ofKey(key), severity: 'info', message: `the model decides from the ${descriptionKey} whether to read this rule, and there is none`,
        next: `add a ${descriptionKey} that says when the rule applies`,
      }];
    }
    if (code === 'never-attached') {
      return [{
        ...about, rule: 'HN305', line: ofKey(key), loss: true,
        message: `${spec.name}'s docs say that ${key}: ${String(fields[key])} loads a rule when a matching file is used, but it never loaded when honor was checked against ${spec.verified.version}`,
        next: `use ${key}: ${always}, or put the text in a file that always loads`,
      }];
    }
    const lost = { ...about, loss: true } as const;
    const list = textOnly.find((name) => typeof fields[name] === 'object' && fields[name] !== null);
    if (state === 'bad') return [{ ...lost, rule: 'HN302', line: 1, message: 'the frontmatter cannot be parsed, so this rule never loads', next: 'fix the YAML between the --- lines' }];
    if (list !== undefined) {
      return [{ ...lost, rule: 'HN302', line: ofKey(list), message: `${list} is not plain text, so ${spec.name} never loads this rule`, next: `write ${list} as one text, such as ${list}: "a, b"` }];
    }
    if (Object.hasOwn(fields, key)) {
      return [{ ...lost, rule: 'HN305', line: ofKey(key), message: `${key}: ${JSON.stringify(fields[key])} means nothing to ${spec.name}, so this rule never loads`, next: `use one of ${Object.keys(values).join(', ')}` }];
    }
    const other = lookalikes.find((name) => Object.hasOwn(fields, name));
    if (other !== undefined) return [{ ...lost, rule: 'HN303', line: ofKey(other), message: `${spec.name} ignores ${other} and finds no ${key}, so this rule never loads`, next: add }];
    return [{ ...lost, rule: 'HN305', line: 1, message: `no ${key} in the frontmatter, so ${spec.name} never loads this rule`, next: add }];
  }));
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

function inRule(repo: Repo, run: Run, slot: Slot, path: string, base: string): Finding[] {
  const { spec } = run;
  const { key, lookalikes, fact, gate, anchored = false } = slot.patterns!;
  const text = textAt(repo, onDisk(repo, run, path));
  if (text === null) return [];
  const { ofKey, ofPattern } = linesIn(text, key);
  const about = { tool: spec.id, path, launchDir: '.', facts: factsOf(spec, [fact]) };

  const { state, fields } = readFrontmatter(text);
  const never = gate ? `so this rule is never added by itself` : null;
  if (state === 'bad') {
    return [{
      ...about, rule: 'HN302', line: 1, message: `the frontmatter cannot be parsed, ${never ?? `so ${spec.name} always loads this rule`}`,
      next: 'fix the YAML between the --- lines',
    }];
  }
  const quoted = gate ? fields[gate.key] : undefined;
  if (gate && typeof quoted === 'string' && /^(?:true|false)$/i.test(quoted.trim())) {
    const word = quoted.trim().toLowerCase();
    return [{
      ...about, rule: 'HN305', line: ofKey(gate.key), facts: factsOf(spec, [gate.fact]),
      message: `${gate.key}: "${quoted}" is quoted, so it is the text ${word} and not a YAML boolean; ${spec.name} does not treat it as ${word}`,
      next: `remove the quotes around ${word}`,
    }];
  }
  if (gate && fields[gate.key] === true) {
    return !Object.hasOwn(fields, key) || patternEntries(fields[key]).length === 0 ? [] : [{
      ...about, rule: 'HN306', line: ofKey(key), facts: factsOf(spec, [gate.fact]),
      message: `${gate.key} is true, so ${spec.name} loads this rule for every request and ignores ${key}`,
      next: `set ${gate.key} to false to limit it to ${key}, or delete ${key}`,
    }];
  }
  if (!Object.hasOwn(fields, key) || (gate && patternEntries(fields[key]).length === 0)) {
    const used = lookalikes.find((name) => ![undefined, null, '', true].includes(fields[name] as string));
    if (used !== undefined) {
      return [{ ...about, rule: 'HN303', line: ofKey(used), message: `${spec.name} ignores ${used}, ${never ?? 'so it always loads this rule'}`, next: `use ${key} instead` }];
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
    const at = { ...about, line: ofPattern(raw), key: `${path}:${raw}` };
    if (expanded.length > 0 && expanded.every((p) => NEVER.test(p))) {
      return [{ ...at, rule: 'HN304', message: `${raw} can never match in ${spec.name}`, next: `write it relative to ${base || 'the repo root'}, without ./ or ../` }];
    }
    if (expanded.length === 0 || /^[!#]/.test(raw)) return [];
    const matches = patternTest(expanded, { anchored });
    const mayMatch = expanded.map(quickTest);
    return files.some((f, i) => mayMatch.some((test) => test(lower[i]!)) && matches(f)) ? [] : [{
      ...at, rule: 'HN301', message: `${raw} matches no files`,
      next: anchored && !raw.includes('/') ? `write **/${raw} if it should match in every folder` : 'fix the pattern or delete it',
    }];
  });
}

/** Finds the lines of keys and patterns in frontmatter. A comment or a description can hold the same words. */
function linesIn(text: string, patternKey: string): { ofKey: (key: string) => number; ofPattern: (raw: string) => number } {
  const lines = text.slice(0, frontmatterEnd(text)).split('\n').map((line) => (/^\s*#/.test(line) ? '' : line));
  const keyAt = (line: string): string | undefined => /^["']?([\w-]+)["']?\s*:/.exec(line)?.[1];
  const ofKey = (key: string): number => {
    const at = lines.findIndex((line) => keyAt(line) === key);
    return at < 0 ? 1 : at + 1;
  };
  const start = ofKey(patternKey);
  const after = lines.findIndex((line, i) => i >= start && keyAt(line) !== undefined);
  const block = lines.slice(start - 1, after < 0 ? undefined : after);
  const ofPattern = (raw: string): number => {
    const holds = (line: string): boolean => {
      for (let at = line.indexOf(raw); at >= 0; at = line.indexOf(raw, at + 1)) {
        // `lib/**` is also the start of `lib/**/*.ts`, which is another pattern.
        if (/^$|[\s"',[]/.test(line[at - 1] ?? '') && /^$|[\s"',\]]/.test(line[at + raw.length] ?? '')) return true;
      }
      return false;
    };
    return start + Math.max(0, block.findIndex(holds));
  };
  return { ofKey, ofPattern };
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
