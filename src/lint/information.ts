import { basename } from '../core/paths.ts';
import { bytes } from '../views/style.ts';
import { factsOf } from './read.ts';
import type { Finding, Repo } from './types.ts';

const LARGE = 16_000;

/** HN501, HN502 and HN901: worth knowing, but nothing in the instructions is wrong. */
export function information(repo: Repo): Finding[] {
  return repo.runs.flatMap(({ spec, launchDir, result, trace }) => [
    ...result.units.flatMap((unit): Finding[] => {
      const base = { tool: spec.id, path: unit.path, line: null, launchDir, facts: factsOf(spec, unit.reason.facts) };
      if (unit.when === 'start' && unit.loaded.bytes > LARGE) {
        return [{ ...base, rule: 'HN501', message: `${bytes(unit.loaded.bytes)} always loaded`, next: 'move parts that are rarely needed elsewhere' }];
      }
      const from = String(unit.reason.params.launchDir);
      // Nobody starts a tool inside a settings folder such as .claude.
      if (unit.reason.code !== 'needs-launch-dir' || basename(from).startsWith('.')) return [];
      return [{ ...base, rule: 'HN502', launchDir: '.', message: `loads only when started in or below ${from}/`, next: 'repeat what matters in a file at the root' }];
    }),
    ...trace.config.map(({ path, problem, effect }): Finding => ({
      rule: 'HN901', tool: spec.id, path, line: null, key: `${path}:${problem}`, launchDir: '.', facts: [],
      message: effect ? `${problem}, so it ${effect}` : `${problem}, so ${spec.name} was checked with its defaults`, next: effect ? 'write a simpler pattern' : 'fix the file',
    })),
  ]);
}
