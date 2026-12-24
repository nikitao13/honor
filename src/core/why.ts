import { absolutePath } from './compile.ts';
import { byCodeUnit } from './paths.ts';
import { decode } from './text.ts';
import type { CompiledContext, ContextUnit, Environment, FactId, LoadStatus, Scenario, Segment, ToolSpec } from './types.ts';

/** What happens to the matching text, which can differ from what happens to its file. */
export interface LineFate {
  tool: string;
  /** Null when the tool does not look at the file. */
  status: LoadStatus | null;
  /** Why the text is lost although its file loads or could load. */
  lost?: 'cut' | 'removed';
  /** The file may be cut before this line, depending on the model. */
  mayBeCut?: true;
  unit?: ContextUnit;
}

export interface Match {
  path: string;
  outsideRepo: boolean;
  line: number;
  text: string;
  /** Character offset of the first match in the text. */
  at: number;
  tools: LineFate[];
}

export interface WhyResult { matches: Match[]; filesSearched: number }
export type Compiled = { spec: ToolSpec; result: CompiledContext };

const NEWLINE = 10;
const encoder = new TextEncoder();

export function why(env: Environment, scenario: Scenario, compiled: Compiled[], query: string): WhyResult {
  // The u flag compares case without changing the length of the text.
  const pattern = new RegExp(query.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'), 'giu');
  const files = new Map<string, { path: string; outsideRepo: boolean; units: Map<string, ContextUnit> }>();
  for (const { spec, result } of compiled) {
    for (const unit of result.units) {
      if (unit.reason.code === 'missing' || unit.reason.code === 'remote-url') continue;
      const absolute = absolutePath(env, spec, scenario, unit.path);
      const file = files.get(absolute) ?? { path: unit.path, outsideRepo: unit.outsideRepo, units: new Map() };
      file.units.set(spec.id, unit);
      files.set(absolute, file);
    }
  }

  const matches: Match[] = [];
  for (const [absolute, file] of files) {
    let bytes: Uint8Array;
    try {
      bytes = env.fs.readFile(absolute);
    } catch {
      continue; // compile already reports it as unreadable
    }
    let line = 0;
    for (let start = 0; start < bytes.length; ) {
      const newline = bytes.indexOf(NEWLINE, start);
      const end = newline < 0 ? bytes.length : newline;
      const raw = bytes.subarray(start, end);
      const text = decode(raw);
      const found = [...text.matchAll(pattern)];
      line++;
      if (found.length > 0) {
        // Invalid UTF-8 has no exact character positions, so the whole line stands in.
        const exact = encoder.encode(text).length === raw.length;
        const ranges = found.map((m): [number, number] => {
          if (!exact) return [start, end];
          const from = start + encoder.encode(text.slice(0, m.index)).length;
          return [from, from + encoder.encode(m[0]).length];
        });
        matches.push({
          path: file.path,
          outsideRepo: file.outsideRepo,
          line,
          text,
          at: found[0]!.index,
          tools: compiled.map(({ spec }) => fateFor(spec.id, file.units.get(spec.id), ranges)),
        });
      }
      start = end + 1;
    }
  }
  matches.sort((a, b) => byCodeUnit(a.path, b.path) || a.line - b.line);
  return { matches, filesSearched: files.size };
}

const RANK: Record<LoadStatus, number> = { LOADED: 0, TRUNCATED: 1, CONDITIONAL: 2, DROPPED: 3 };

/** When the text appears more than once on the line, the copy that fares best counts. */
function fateFor(tool: string, unit: ContextUnit | undefined, ranges: [number, number][]): LineFate {
  if (!unit) return { tool, status: null };
  const fates = ranges.map((range) => fateOf(tool, unit, range));
  return fates.reduce((best, next) => (RANK[next.status!] < RANK[best.status!] ? next : best));
}

function fateOf(tool: string, unit: ContextUnit, [from, to]: [number, number]): LineFate {
  if (unit.status === 'DROPPED') return { tool, status: 'DROPPED', unit };
  const touched = unit.segments.filter((s) => s.start < to && from < s.end);
  const has = (fate: Segment['fate']): boolean => touched.some((s) => s.fate === fate);
  const kept = has('loaded') || has('unloaded');
  if (!kept) return { tool, status: 'DROPPED', lost: has('cut') ? 'cut' : 'removed', unit };
  if (has('cut')) return { tool, status: 'TRUNCATED', lost: 'cut', unit };
  if (has('stripped')) return { tool, status: 'TRUNCATED', lost: 'removed', unit };
  // Bytes are at least as many as characters, so this never misses a line at risk.
  const mayBeCut = unit.caveat !== undefined && to > unit.caveat.params.min!;
  return { tool, status: unit.status === 'CONDITIONAL' ? 'CONDITIONAL' : 'LOADED', unit, ...(mayBeCut && { mayBeCut }) };
}

/** Assumptions behind the fates shown, as id and claim. */
export function assumptionsIn(matches: Match[], compiled: Compiled[]): { id: string; claim: string }[] {
  const out = new Map<string, string>();
  for (const { tools } of matches) {
    for (const { tool, unit, mayBeCut } of tools) {
      const { facts } = compiled.find((c) => c.spec.id === tool)!.spec;
      const used: FactId[] = [...(unit?.reason.facts ?? []), ...(mayBeCut ? unit!.caveat!.facts : [])];
      for (const id of used) {
        const fact = facts[id];
        if (fact?.assumption) out.set(fact.assumption, fact.claim);
      }
    }
  }
  return [...out].map(([id, claim]) => ({ id, claim })).sort((a, b) => byCodeUnit(a.id, b.id));
}
