import { blockComments } from '../core/markdown.ts';
import { lineFinder } from '../core/text.ts';
import type { ContextUnit, ToolSpec } from '../core/types.ts';
import { onDisk, slotOf, textAt } from './read.ts';
import type { Finding, Repo, Run } from './types.ts';

const HIDDEN = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\u200b-\u200d\ufeff]/g;
const hex = (char: string): string => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')}`;

const stripsComments = (spec: ToolSpec, unit: ContextUnit): boolean =>
  (unit.id.startsWith('config-listed:') ? spec.listedFiles?.clean : slotOf(spec, unit)?.clean)?.htmlComments === true;

/** In-repo files that reach at least one tool, with the tools that read each. */
function readers(repo: Repo): Map<string, { run: Run; unit: ContextUnit }[]> {
  const out = new Map<string, { run: Run; unit: ContextUnit }[]>();
  for (const run of repo.runs) {
    for (const unit of run.result.units) {
      if (unit.status === 'DROPPED' || unit.outsideRepo || unit.reason.code === 'remote-url') continue;
      const list = out.get(unit.path) ?? [];
      list.push({ run, unit });
      out.set(unit.path, list);
    }
  }
  return out;
}

/** HN601 to HN603: text that one tool reads differently from another, or that hides from a human reviewer. */
export function semantic(repo: Repo): Finding[] {
  const files = readers(repo);
  return [...htmlComments(repo, files), ...remoteUrls(repo), ...invisible(repo, files)];
}

function htmlComments(repo: Repo, files: Map<string, { run: Run; unit: ContextUnit }[]>): Finding[] {
  return [...files].flatMap(([path, reads]): Finding[] => {
    const strips = [...new Set(reads.filter(({ run, unit }) => stripsComments(run.spec, unit)).map(({ run }) => run.spec.name))];
    const keeps = [...new Set(reads.filter(({ run, unit }) => !stripsComments(run.spec, unit)).map(({ run }) => run.spec.name))];
    if (strips.length === 0 || keeps.length === 0) return [];
    const text = textAt(repo, onDisk(repo, reads[0]!.run, path));
    const first = text === null ? undefined : blockComments(text)[0];
    if (!text || !first) return [];
    return [{
      rule: 'HN601', tool: null, path, line: lineFinder(text)(first[0]), launchDir: '.', facts: [],
      message: `${strips.join(', ')} strips this HTML comment, but ${keeps.join(', ')} keeps it verbatim`,
      next: 'move the comment out of the instruction file, or accept that the tools read different text',
    }];
  });
}

function remoteUrls(repo: Repo): Finding[] {
  const seen = new Set<string>();
  return repo.runs.flatMap(({ spec, result }) => result.units.flatMap((unit): Finding[] => {
    if (unit.reason.code !== 'remote-url') return [];
    const key = `${spec.id}\n${unit.path}`;
    if (seen.has(key)) return [];
    seen.add(key);
    return [{
      rule: 'HN602', tool: spec.id, path: unit.path, line: null, key, launchDir: '.', facts: [],
      message: `${spec.name} instructions come from a remote URL, which can change or inject untrusted instructions`,
      next: 'copy the instructions into the repo, or pin and review the URL',
    }];
  }));
}

function invisible(repo: Repo, files: Map<string, { run: Run; unit: ContextUnit }[]>): Finding[] {
  return [...files].flatMap(([path, reads]): Finding[] => {
    const text = textAt(repo, onDisk(repo, reads[0]!.run, path));
    if (text === null) return [];
    const found = [...text.matchAll(HIDDEN)];
    if (found.length === 0) return [];
    const codes = [...new Set(found.map((m) => hex(m[0])))];
    return [{
      rule: 'HN603', tool: null, path, line: lineFinder(text)(found[0]!.index), launchDir: '.', facts: [],
      message: `contains hidden Unicode characters (${codes.join(', ')}) that a reader cannot see`,
      next: 'remove hidden Unicode characters from this instruction file',
    }];
  });
}
