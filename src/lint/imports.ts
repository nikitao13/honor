import { frontmatterEnd } from '../core/frontmatter.ts';
import { findImports } from '../core/markdown.ts';
import { basename, byCodeUnit, join, relative } from '../core/paths.ts';
import { lineFinder } from '../core/text.ts';
import type { ContextUnit } from '../core/types.ts';
import { factsOf, folderOf, inRepo, onDisk, type Ref, refsIn, slotOf, textAt } from './read.ts';
import type { Finding, Repo, Run } from './types.ts';

export const DOCUMENT = /\.(?:md|mdx|mdc|markdown|txt|rst|adoc|asciidoc)$/i;

/**
 * Whether `@name` is surely a path. Package names (`@scope/pkg.js`), aliases (`@/components/Button.tsx`) and
 * handles (`@john.go`) look like imports of code files, so those need a line of their own and a first folder that exists.
 */
function surelyPath(repo: Repo, from: string, written: string, alone: boolean): boolean {
  const path = written.replace(/^@/, '');
  if (/^(?:\.\.?|~)\//.test(path) || DOCUMENT.test(path)) return true;
  const slash = path.indexOf('/');
  return alone && slash > 0 && repo.env.fs.stat(join(folderOf(repo, from), path.slice(0, slash))) === 'dir';
}

type RefAt = (absolute: string, line: number, to: string) => Ref | undefined;

/** HN201 to HN205: imports that are lost, wait, go in circles or are not understood. */
export function imports(repo: Repo): Finding[] {
  const known = new Map<string, Ref[]>();
  const refs = (absolute: string): Ref[] => {
    const found = known.get(absolute) ?? refsIn(repo, absolute);
    known.set(absolute, found);
    return found;
  };
  const places = new Map<string, Map<string, Ref>>();
  /** The import on that line that leads there, as it is written. */
  const refAt: RefAt = (absolute, line, to) => {
    let known = places.get(absolute);
    if (!known) {
      known = new Map(refs(absolute).toReversed().map((r) => [`${r.line}\n${r.to}`, r]));
      places.set(absolute, known);
    }
    return known.get(`${line}\n${to}`);
  };
  const found = repo.runs.flatMap((run) => (run.spec.imports
    ? run.result.units.flatMap((unit) => forImport(repo, run, unit, refAt))
    : run.result.units.flatMap((unit) => [...(run.spec.block ? forPasted(run, unit) : []), ...notExpanded(repo, run, unit, refs)])));
  return [...found, ...backslashes(repo), ...cycles(repo)];
}

/** `@docs\guide.md` is skipped without a word, so it needs its own finding. */
function backslashes(repo: Repo): Finding[] {
  const seen = new Set<string>();
  return repo.runs.flatMap((run): Finding[] => {
    if (!run.spec.imports) return [];
    return run.result.units.flatMap((unit): Finding[] => {
      if (unit.status === 'DROPPED' || !slotOf(run.spec, unit)?.imports) return [];
      const absolute = onDisk(repo, run, unit.path);
      const text = textAt(repo, absolute);
      if (text === null) return [];
      const body = frontmatterEnd(text);
      const lineOf = lineFinder(text);
      const rest = text.slice(body);
      // The reference ends at the first backslash, so what findImports returns is only the part before it.
      return findImports(rest).flatMap(({ offset }): Finding[] => {
        const path = /^@?((?:[^\s\\]|\\ )*\\(?! )\S*)/.exec(rest.slice(offset))?.[1];
        if (path === undefined) return [];
        const line = lineOf(body + offset);
        const key = `${run.spec.id}:${unit.path}:${line}:${path}`;
        if (seen.has(key)) return [];
        seen.add(key);
        return [{
          rule: 'HN201', tool: run.spec.id, path: unit.path, line, key, launchDir: run.launchDir, loss: true, severity: 'warning',
          facts: factsOf(run.spec, [run.spec.imports!.facts.load]),
          message: `@${path} is written with a backslash, so it is skipped silently`,
          next: `write it with forward slashes: @${path.replaceAll('\\', '/')}`,
        }];
      });
    });
  });
}

function forImport(repo: Repo, run: Run, unit: ContextUnit, refAt: RefAt): Finding[] {
  const { spec, launchDir, result } = run;
  const { code, params } = unit.reason;
  if (!unit.importedFrom || !['missing', 'gitignored', 'too-deep', 'file-type', 'needs-approval'].includes(code)) return [];
  const { path, line } = unit.importedFrom;
  const target = onDisk(repo, run, unit.path);
  const from = onDisk(repo, run, path);
  const ref = refAt(from, line, target);
  const written = ref?.written ?? unit.path;
  const unsure = !surelyPath(repo, from, written, ref?.alone ?? true) && { severity: 'info', next: 'fix the path, or put it in backticks if it is not an import' } as const;
  const base = { tool: spec.id, path, line, key: `${path}:${line}:${unit.path}`, launchDir, facts: factsOf(spec, unit.reason.facts) };

  // Another machine may have the file or not. In repo scope the answer must be the same on both.
  if (unit.outsideRepo && (code === 'needs-approval' || (code === 'missing' && repo.scope === 'repo'))) {
    return [{
      ...base, rule: 'HN204', severity: 'warning',
      message: `${written} is outside the repo: it waits for approval, and other machines may not have it`,
      next: 'move the file into the repo',
      ...unsure,
    }];
  }
  if (code === 'gitignored') {
    return [{
      ...base, rule: 'HN204', severity: 'info', message: `${written} is left out by a .gitignore, so a fresh checkout does not have it`,
      next: 'commit the file if everyone needs it, or import it from CLAUDE.local.md',
    }];
  }
  if (code === 'missing') {
    if (unsure) return [{ ...base, ...unsure, rule: 'HN201', message: `${written} does not exist, so nothing loads if it is meant as an import` }];
    return [{ ...base, rule: 'HN201', loss: true, message: `${written} does not exist, and it is skipped silently`, next: 'create the file or remove the import' }];
  }
  if (code === 'file-type') {
    // A picture is left out on purpose. A document surely holds instructions, and they are lost.
    return [{
      ...base, rule: 'HN205', ...(DOCUMENT.test(unit.path) && { severity: 'warning', loss: true } as const),
      message: `${written} ends in .${params.ending}, which ${spec.name} does not load as an import, so it stays literal text`,
      next: 'import a text file instead, or remove the import',
      ...unsure,
    }];
  }
  if (code === 'too-deep') {
    return [{
      ...base, rule: 'HN202', loss: true, message: `${written} is more than ${params.max} imports deep, so it is not loaded`,
      next: 'import it from a file nearer the start',
    }];
  }
  // What a waiting file imports waits with it; one finding is enough.
  const parentWaits = result.units.some((u) => u.path === path && u.reason.code === 'needs-approval');
  return parentWaits ? [] : [{
    ...base, rule: 'HN204', message: `${written} waits for approval`, next: `approve it once in ${spec.name}, or start at the repo root`,
  }];
}

/** Imports with a label, which are surely meant as such. */
function forPasted({ spec, launchDir }: Run, unit: ContextUnit): Finding[] {
  const { code, facts } = unit.reason;
  if (!unit.importedFrom) return [];
  const { path, line } = unit.importedFrom;
  const base = { tool: spec.id, path, line, key: `${path}:${line}:${unit.path}`, launchDir, facts: factsOf(spec, facts) };
  switch (code) {
    case 'missing': return [{ ...base, rule: 'HN201', loss: true, message: `${unit.path} does not exist, so the import stays text`, next: 'create the file or remove the import' }];
    case 'outside-repo': return [{
      ...base, rule: 'HN201', loss: true, message: `${unit.path} ${unit.outsideRepo ? 'is' : 'links to a file'} outside the repo, and ${spec.name} imports nothing from there`, next: 'move the file into the repo',
    }];
    case 'gitignored': return [{
      ...base, rule: 'HN204', severity: 'info', message: `${unit.path} is left out by a .gitignore, so a fresh checkout does not have it`, next: 'commit the file if everyone needs it',
    }];
    case 'too-deep': return [{
      ...base, rule: 'HN202', loss: true, message: `${unit.path} is imported by an imported file, and ${spec.name} follows only one import`, next: 'import it from the file that loads first',
    }];
    default: return [];
  }
}

function notExpanded(repo: Repo, run: Run, unit: ContextUnit, refs: (absolute: string) => Ref[]): Finding[] {
  if (unit.status === 'DROPPED' || unit.reason.code === 'remote-url') return [];
  // A file that the tool reads only for another tool is that tool's business, unless this tool is the one asked about.
  if (repo.specs.length > 1 && slotOf(run.spec, unit)?.foreign) return [];
  // A tool that loads the file on its own loses nothing when the reference stays text.
  const loads = new Set(run.result.units.filter((u) => u.status === 'LOADED' || u.status === 'TRUNCATED').map((u) => onDisk(repo, run, u.path)));
  return refs(onDisk(repo, run, unit.path))
    .filter((ref) => inRepo(repo, ref.to) && repo.env.fs.stat(ref.to) === 'file' && !loads.has(ref.to) && !repo.shared.notInCheckout(relative(repo.root, ref.to)))
    .map((ref) => ({
      rule: 'HN205', tool: run.spec.id, path: unit.path, line: ref.line, key: `${unit.path}:${ref.line}:${ref.written}`, launchDir: '.', facts: [],
      message: `${ref.written} stays literal text`,
      next: run.spec.block ? `write @[${basename(ref.to)}](${ref.written.slice(1)}) for ${run.spec.name}, or repeat what matters in this file` : 'repeat what matters in this file',
    }));
}

function cycles(repo: Repo): Finding[] {
  return repo.specs.flatMap((spec): Finding[] => {
    const next = new Map<string, Map<string, number>>();
    for (const { trace } of repo.runs.filter((r) => r.spec === spec)) {
      for (const { from, to, line } of trace.imports) next.set(from, (next.get(from) ?? new Map()).set(to, line));
    }
    const reach = (start: string): Set<string> => {
      const seen = new Set<string>();
      const pending = [...(next.get(start)?.keys() ?? [])];
      for (let at = pending.pop(); at !== undefined; at = pending.pop()) {
        if (seen.has(at)) continue;
        seen.add(at);
        pending.push(...(next.get(at)?.keys() ?? []));
      }
      return seen;
    };
    const done = new Set<string>();
    const out: Finding[] = [];
    for (const path of [...next.keys()].sort(byCodeUnit)) {
      if (done.has(path)) continue;
      const from = reach(path);
      if (!from.has(path)) continue;
      const loop = [...from].filter((other) => reach(other).has(path)).sort(byCodeUnit);
      loop.forEach((p) => done.add(p));
      const line = [...next.get(path)!].find(([to]) => loop.includes(to))![1];
      out.push({
        rule: 'HN203', tool: spec.id, path, line, launchDir: '.', facts: [],
        message: loop.length === 1 ? 'imports itself; it loads once' : `${loop.join(', ')} import each other; each loads once`,
        next: 'remove one of the imports',
      });
    }
    return out;
  });
}
