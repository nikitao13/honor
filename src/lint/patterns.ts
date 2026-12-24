import ignore from 'ignore';
import { patternEntries, readFrontmatter } from '../core/frontmatter.ts';
import { belowLaunch } from './imports.ts';
import { factsOf, onDisk, slotOf, textAt } from './read.ts';
import type { Finding, Repo, Run } from './types.ts';

/** Paths are matched without a leading `./`, and files above the folder never match. */
const NEVER = /^(?:\.\.?(?:\/|$)|[A-Za-z]:)/;

/** HN301 to HN304: rules that load at the wrong time because of their frontmatter, and listed files that do not exist. */
export function patterns(repo: Repo): Finding[] {
  const done = new Set<string>();
  return repo.runs.flatMap((run) => run.result.units.flatMap((unit): Finding[] => {
    const { spec, launchDir } = run;
    if (unit.reason.code === 'missing' && !unit.importedFrom) {
      return [{
        rule: 'HN301', tool: spec.id, path: unit.path, line: null, key: belowLaunch(launchDir, unit.path), launchDir: '.', loss: true,
        facts: factsOf(spec, unit.reason.facts), message: `listed in the ${spec.name} config, but it does not exist`,
        next: 'create the file or remove the entry',
      }];
    }
    const slot = slotOf(spec, unit);
    if (!slot?.patterns || !slot.folder || unit.status === 'DROPPED' || unit.outsideRepo || unit.scope === 'user') return [];
    const inside = `/${unit.path}`.lastIndexOf(`/${slot.folder.path}/`);
    if (inside < 0 || done.has(`${spec.id}\n${unit.path}`)) return [];
    done.add(`${spec.id}\n${unit.path}`);
    return inRule(repo, run, unit.path, inside === 0 ? '' : unit.path.slice(0, inside - 1));
  }));
}

function inRule(repo: Repo, run: Run, path: string, base: string): Finding[] {
  const { spec } = run;
  const { key, lookalikes, fact } = spec.slots.find((s) => s.patterns)!.patterns!;
  const text = textAt(repo, onDisk(repo, run, path));
  if (text === null) return [];
  const head = text.split('\n');
  const lineOf = (wanted: string): number => {
    const at = head.findIndex((line, i) => i > 0 && line.includes(wanted));
    return at < 0 ? 1 : at + 1;
  };
  const about = { tool: spec.id, path, launchDir: '.', facts: factsOf(spec, [fact]) };

  const { state, fields } = readFrontmatter(text);
  if (state === 'bad') {
    return [{
      ...about, rule: 'HN302', line: 1, message: `the frontmatter cannot be parsed, so ${spec.name} always loads this rule`,
      next: 'fix the YAML between the --- lines',
    }];
  }
  if (!Object.hasOwn(fields, key)) {
    const used = lookalikes.find((name) => ![undefined, null, '', true].includes(fields[name] as string));
    return used === undefined ? [] : [{
      ...about, rule: 'HN303', line: lineOf(`${used}:`), message: `${spec.name} ignores ${used}, so it always loads this rule`, next: `use ${key} instead`,
    }];
  }

  const files = repo.index.files.filter((f) => base === '' || f.startsWith(`${base}/`)).map((f) => (base === '' ? f : f.slice(base.length + 1)));
  return patternEntries(fields[key]).flatMap(({ raw, expanded }): Finding[] => {
    const at = { ...about, line: lineOf(raw), key: `${path}:${raw}` };
    if (expanded.length > 0 && expanded.every((p) => NEVER.test(p))) {
      return [{ ...at, rule: 'HN304', message: `${raw} can never match in ${spec.name}`, next: `write it relative to ${base || 'the repo root'}, without ./ or ../` }];
    }
    if (expanded.length === 0 || /^[!#]/.test(raw)) return [];
    const matcher = ignore({ ignorecase: true }).add(expanded);
    return files.some((f) => matcher.ignores(f)) ? [] : [{ ...at, rule: 'HN301', message: `${raw} matches no files`, next: 'fix the pattern or delete it' }];
  });
}
