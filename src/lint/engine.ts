import { byCodeUnit } from '../core/paths.ts';
import { type Diagnostic, type Finding, RULES, type Severity } from './types.ts';

const RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 };
const DIRS_SHOWN = 3;

/** Only behaviour that was seen or read in the source may support an error. */
function judge(finding: Finding): { severity: Severity; cappedBy?: string } {
  const severity = finding.severity ?? RULES[finding.rule].severity;
  if (severity !== 'error') return { severity };
  if (finding.facts.length === 0) return { severity: 'warning', cappedBy: 'no evidence' };
  const weak = finding.facts.find((f) => f.evidence !== 'observed' && f.evidence !== 'source');
  return weak ? { severity: 'warning', cappedBy: weak.assumption ?? 'docs' } : { severity };
}

/** Null when the finding also occurs at the root. Folders below another one in the list add nothing. */
function places(findings: Finding[]): string[] | null {
  const dirs = [...new Set(findings.map((f) => f.launchDir))].sort(byCodeUnit);
  if (dirs.includes('.')) return null;
  return dirs.filter((dir) => !dirs.some((other) => dir.startsWith(`${other}/`)));
}

function started(dirs: string[]): string {
  const hidden = dirs.length - DIRS_SHOWN;
  const names = hidden > 0 ? [...dirs.slice(0, DIRS_SHOWN), `${hidden} more folder${hidden === 1 ? '' : 's'}`] : dirs;
  const last = names.at(-1)!;
  return ` when started in ${names.length > 1 ? `${names.slice(0, -1).join(', ')} or ${last}` : last}`;
}

/** Turns what the rules found into one sorted list without repeats. */
export function diagnose(findings: Finding[], toolOrder: string[]): Diagnostic[] {
  const groups = new Map<string, Finding[]>();
  for (const finding of findings) {
    // Tools with other numbers or other advice get a finding of their own, so no text speaks for a tool it is wrong about.
    const key = JSON.stringify([finding.rule, finding.key ?? `${finding.path}:${finding.line}`, finding.message, finding.detail, finding.next]);
    const group = groups.get(key);
    if (group) group.push(finding);
    else groups.set(key, [finding]);
  }

  const out = [...groups.values()].map((group): Diagnostic => {
    const first = group[0]!;
    const judged = group.map((finding) => ({ finding, ...judge(finding) }));
    const severity = judged.map((j) => j.severity).reduce((a, b) => (RANK[b] < RANK[a] ? b : a));
    // Only the copies that decide the severity explain it.
    const deciding = judged.filter((j) => j.severity === severity);
    const [cappedBy] = deciding.flatMap((j) => j.cappedBy ?? []).sort(byCodeUnit);
    const dirs = places(group);
    const assumptions = new Set(deciding.flatMap((j) => j.finding.facts.flatMap((fact) => fact.assumption ?? [])));
    return {
      rule: first.rule,
      name: RULES[first.rule].name,
      severity,
      ...(cappedBy !== undefined && { cappedBy }),
      assumptions: [...assumptions].sort(byCodeUnit),
      loss: group.some((f) => f.loss),
      tools: toolOrder.filter((id) => group.some((f) => f.tool === id)),
      path: first.path,
      line: first.line,
      ...(dirs && { launchDirs: dirs }),
      message: `${first.message}${dirs ? started(dirs) : ''}${first.detail ? ` (${first.detail})` : ''}`,
      next: first.next,
    };
  });
  return out.sort((a, b) =>
    RANK[a.severity] - RANK[b.severity] || byCodeUnit(a.rule, b.rule) || byCodeUnit(a.path, b.path)
    || (a.line ?? 0) - (b.line ?? 0) || byCodeUnit(a.message, b.message));
}
