import type { ContextUnit, Limit } from '../core/types.ts';
import { bytes, count } from '../views/style.ts';
import { factsOf } from './read.ts';
import type { Finding, Repo, Run } from './types.ts';

const NEAR = 0.85;

const settingOf = ({ max: { config } }: Limit): string => (typeof config === 'string' ? config : config.join('.'));
const inLimit = (limit: Limit) => (unit: ContextUnit): boolean => limit.slots.some((id) => unit.id.startsWith(`${id}:`));
const largest = (units: ContextUnit[]): ContextUnit | undefined =>
  units.reduce<ContextUnit | undefined>((a, b) => (a && a.loaded.bytes >= b.loaded.bytes ? a : b), undefined);

/** Loaded files that share a budget, in the order they spend it. */
const spenders = (run: Run, limit: Limit): ContextUnit[] => run.result.units.filter((u) => u.order !== null && inLimit(limit)(u));

/** HN101 to HN104: files that are cut, lost to a size limit, or close to one. */
export function sizes(repo: Repo): Finding[] {
  // The numbers differ from folder to folder, so only the fullest one is reported for each file.
  const near = new Map<string, { used: number; finding: Finding }>();
  for (const one of repo.runs.flatMap(nearCap)) {
    const key = `${one.finding.tool}\n${one.finding.path}`;
    if (one.used > (near.get(key)?.used ?? 0)) near.set(key, one);
  }
  return [...repo.runs.flatMap((run) => run.result.units.flatMap((unit) => forUnit(run, unit))), ...[...near.values()].map((n) => n.finding)];
}

function forUnit(run: Run, unit: ContextUnit): Finding[] {
  const { spec, launchDir } = run;
  const { code, params, facts } = unit.reason;
  const base = { tool: spec.id, path: unit.path, launchDir, facts: factsOf(spec, facts) };

  if (code === 'cut' || code === 'over-budget') {
    const limit = spec.limits.find((l) => inLimit(l)(unit));
    if (!limit) {
      const { cutLine, lostBytes } = unit.truncation!;
      return [{
        ...base, rule: 'HN101', line: cutLine, loss: true, message: `${bytes(lostBytes)} lost`,
        detail: `${spec.name} keeps ${bytes(Number(params.max))} of each file`,
        next: `trim ${unit.path} by ${bytes(lostBytes)}, or split it into files in deeper folders`,
      }];
    }
    const chain = run.trace.spent.filter((s) => s.limit === limit.id);
    // Files before this one may have lost something too, so all of them count in full, not only what they used.
    const upTo = chain.slice(0, chain.findIndex((s) => s.path === unit.path) + 1);
    const earlier = upTo.slice(0, -1).filter((s) => s.kept > 0);
    const lost = unit.truncation?.lostBytes ?? unit.file.bytes;
    const from = earlier.length === 1 ? earlier[0]!.path : `${earlier.length} other files`;
    const over = upTo.reduce((n, s) => n + s.bytes, 0) - Number(params.max);
    const trim = upTo.slice(0, -1).filter((s) => s.bytes > over).sort((a, b) => b.bytes - a.bytes)[0] ?? upTo.find((s) => s.path === unit.path && s.bytes > over);
    return [{
      ...base,
      rule: code === 'cut' ? 'HN101' : 'HN102',
      line: unit.truncation?.cutLine ?? null,
      loss: true,
      message: code === 'cut' ? `${bytes(lost)} lost` : `the whole file, ${bytes(lost)}, is lost`,
      detail: `${bytes(Number(params.max))} cap${earlier.length > 0 ? `, ${bytes(Number(params.usedBefore))} used by ${from}` : ''}`,
      next: `${trim ? `trim ${trim.path} by ${bytes(over)}` : `trim the files that share the cap by ${bytes(over)}`}, or raise ${settingOf(limit)}`,
    }];
  }
  if (code === 'oversize') {
    return [{
      ...base, rule: 'HN102', line: null, loss: true,
      message: `${bytes(unit.file.bytes)} is over the ${bytes(Number(params.max))} limit, so the whole file is skipped`,
      next: 'split it into smaller files',
    }];
  }
  if (code === 'cut-on-read' || unit.caveat) {
    const { chars = 0, min = 0, max = Number(params.max) } = unit.caveat?.params ?? {};
    const always = code === 'cut-on-read' || chars > max;
    return [{
      ...base,
      rule: always ? 'HN101' : 'HN104',
      line: null,
      facts: factsOf(spec, unit.caveat?.facts ?? facts),
      ...(always && { loss: true }),
      message: always
        ? `cut when ${spec.name} reads a file nearby: at most ${count(max)} characters are kept`
        : `${count(chars)} characters: may be cut when ${spec.name} reads a file nearby, at ${count(min)} to ${count(max)} depending on the model`,
      next: `keep it under ${count(min || spec.onReadLimit!.min)} characters`,
    }];
  }
  return [];
}

function nearCap(run: Run): { used: number; finding: Finding }[] {
  const { spec, result, launchDir } = run;
  return spec.limits.flatMap((limit): { used: number; finding: Finding }[] => {
    const { max, used } = result.budgets.find((b) => b.id === limit.id)!;
    const over = result.units.some((u) => inLimit(limit)(u) && (u.reason.code === 'cut' || u.reason.code === 'over-budget'));
    const top = largest(spenders(run, limit));
    if (max === 0 || over || !top || used / max <= NEAR) return [];
    return [{ used, finding: {
      rule: 'HN103', tool: spec.id, path: top.path, line: null, launchDir, facts: factsOf(spec, [limit.fact]),
      message: `${bytes(used)} is ${Math.floor((used / max) * 100)}% of the ${bytes(max)} shared cap`,
      next: `${bytes(max - used)} left for files in deeper folders`,
    } }];
  });
}
