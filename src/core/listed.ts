import picomatch from 'picomatch';
import type { Candidates } from './candidates.ts';
import { envFlag } from './config.ts';
import { globTest } from './glob.ts';
import { ancestors, byCodeUnit, join, relative } from './paths.ts';
import type { Placing } from './placing.ts';
import type { Scope, Slot, Trace } from './types.ts';
import { NOTHING, sizeOf, type Work } from './work.ts';

/** Places the files and patterns that are listed in config. */
export function placeListed(
  { env, spec, scenario: { root, launchDir }, config, all, home, configDir, within, realPath, identity, display, trace, shared }: Work,
  { read, list }: Candidates,
  { conditional, reported, placed, drop, place }: Placing,
): void {
  if (!spec.listedFiles) return;
  const { fs } = env;
  const { notes } = config;
  const up = ancestors(launchDir);
  const listed = spec.listedFiles;
  const listedSlot: Slot = { id: 'config-listed', names: [], accept: 'readable', loadsBlank: true, ...(listed.clean && { clean: listed.clean }), fact: listed.facts.load };
  const projectEnabled = !envFlag(env.env, listed.projectDisabledByEnv);
  const projectRoot = config.markerRoot ?? launchDir;
  const globUpDirs = up.slice(0, up.indexOf(projectRoot) + 1).filter((dir) => all || within(root, dir));

  /** Null when the pattern is too complex to match. */
  const matchGlob = (baseDir: string, pattern: string): string[] | null => {
    if (!picomatch.scan(pattern).isGlob) {
      const full = join(baseDir, pattern);
      return (all || within(root, full)) && fs.stat(full) === 'file' ? [full] : [];
    }
    const parts = pattern.split('/');
    let split = 0;
    while (split < parts.length && !picomatch.scan(parts[split]!).isGlob) split++;
    const staticPrefix = parts.slice(0, split).join('/');
    const globPart = parts.slice(split).join('/');
    const searchRoot = staticPrefix ? join(baseDir, staticPrefix) : baseDir;
    // In repo scope nothing outside the repo is even listed. A pattern that starts above it can still match inside it.
    const top = all || within(root, searchRoot) ? searchRoot : within(searchRoot, root) ? root : null;
    if (top === null || fs.stat(top) !== 'dir') return [];
    if (/!\(/.test(globPart)) notes.push(`The pattern ${JSON.stringify(globPart)} uses !( ), which honor does not match exactly as the tool does.`);
    const ignoreCase = listed.globIgnoresCaseOn?.includes(env.platform) === true;
    const key = `${searchRoot}\n${globPart}\n${ignoreCase}`;
    const known = shared?.globs.get(key);
    if (known) {
      known.unlisted.forEach((dir) => list(dir)); // adds the notes
      return [...known.files];
    }
    // picomatch reads [!0-9] as the characters ! 0-9; the tools read it as "not 0-9".
    const fold = (text: string): string => (ignoreCase ? text.toLowerCase() : text);
    const matcher = globTest(fold(globPart.replace(/\[!/g, '[^')));
    if (!matcher) return null;
    const out: string[] = [];
    const unlisted: string[] = [];
    // Dependencies and .git are searched too, because the tools do.
    const visit = (dir: string): void => {
      for (const entry of list(dir, unlisted).sort((a, b) => byCodeUnit(a.name, b.name))) {
        const full = join(dir, entry.name);
        if (entry.kind === 'dir') {
          visit(full);
        } else if (entry.kind === 'file' || (entry.kind === 'link' && fs.stat(full) === 'file')) {
          if (matcher(fold(relative(searchRoot, full)))) out.push(full);
        }
      }
    };
    visit(top);
    shared?.globs.set(key, { files: [...out], unlisted });
    return out;
  };

  const matchAbsolute = (pattern: string): string[] | null => {
    if (!picomatch.scan(pattern).isGlob) return fs.stat(pattern) === 'file' ? [pattern] : [];
    const rootMatch = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.exec(pattern)![0];
    return matchGlob(rootMatch, pattern.slice(rootMatch.length));
  };

  const missing = (path: string, from: Pick<Trace['listed'][number], 'entry' | 'config' | 'fromUser'>): void => {
    if (!all && !within(root, path)) return;
    if (placed.has(identity(path)) || reported.has(path)) return;
    const scope: Scope = !within(root, path) && ((home && within(home, path)) || (configDir && within(configDir, path))) ? 'user' : 'project';
    trace?.listed.push({ ...from, path: display(path), found: false, facts: [listed.facts.missing] });
    drop(listedSlot, { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null }, scope, 'missing', {}, [listed.facts.missing]);
  };

  for (const rawEntry of config.get(listed.setting)) {
    if (/^https?:\/\//i.test(rawEntry) && URL.canParse(rawEntry)) {
      conditional.push({
        id: `${listedSlot.id}:${rawEntry}`,
        path: rawEntry,
        outsideRepo: true,
        scope: 'project',
        status: 'CONDITIONAL',
        when: null,
        order: null,
        reason: { code: 'remote-url', kind: 'conditional', params: {}, facts: [listed.facts.remoteUrl] },
        file: sizeOf(0),
        loaded: sizeOf(0),
        segments: [],
      });
      continue;
    }
    const entry = rawEntry.replaceAll('\\', '/');
    let expanded = entry;
    if (entry.startsWith('~/')) {
      if (!home) continue;
      expanded = join(home, entry.slice(2));
    }
    const isAbs = /^(?:\/\/[^/]+\/[^/]+|[A-Za-z]:\/|\/)/.test(expanded);
    const isGlob = picomatch.scan(expanded).isGlob;
    const { label, fromUser: byUser } = config.sourceOf(listed.setting, rawEntry);
    const from = { entry: rawEntry, config: label, fromUser: byUser };
    let matches: string[] = [];
    let tooComplex = false;
    const known = (found: string[] | null): string[] => {
      if (!found) tooComplex = true;
      return found ?? [];
    };
    if (isAbs) {
      if (!all && !isGlob && !within(root, expanded)) continue;
      matches = known(matchAbsolute(expanded)).filter((p) => all || within(root, p));
      if (matches.length === 0 && !isGlob) missing(expanded, from);
    } else if (projectEnabled) {
      const seen = new Set<string>();
      for (const dir of globUpDirs) {
        for (const found of known(matchGlob(dir, expanded))) {
          if (all || within(root, found)) seen.add(found);
        }
      }
      matches = [...seen];
      if (matches.length === 0 && !isGlob) missing(join(launchDir, expanded), from);
    } else if (listed.fallbackToConfigDir && configDir) {
      matches = known(matchGlob(configDir, expanded));
      if (matches.length === 0 && !isGlob) missing(join(configDir, expanded), from);
    }
    if (tooComplex) config.reject(listed.setting, rawEntry);
    // In repo scope, matches outside the repo were left out, so nothing can be said about patterns that lead there.
    const leavesRepo = !all && (isAbs ? !within(root, join(expanded.replace(/[^/]*[*?[{(!+@].*$/, ''), '.')) : expanded.split('/').includes('..'));
    if (isGlob && !leavesRepo && !tooComplex) trace?.listed.push({ ...from, path: null, found: matches.length > 0, facts: [listed.facts.glob] });
    for (const rawPath of matches.sort(byCodeUnit)) {
      const path = listed.resolveRealPath ? realPath(rawPath) : rawPath;
      if (!all && !within(root, path)) continue;
      const file = read(listedSlot, path);
      const scope: Scope = !within(root, path) && ((home && within(home, path)) || (configDir && within(configDir, path))) ? 'user' : 'project';
      if (file.oversize && spec.maxFileBytes) {
        if (!placed.has(identity(path)) && !reported.has(path)) {
          drop(listedSlot, file, scope, 'oversize', { max: spec.maxFileBytes.max }, [spec.maxFileBytes.fact]);
        }
      } else if (!file.bytes) {
        if (!placed.has(identity(path)) && !reported.has(path)) drop(listedSlot, file, scope, 'unreadable');
      } else {
        place(listedSlot, file, {
          scope, status: 'LOADED', when: 'start', code: 'config-listed', params: {},
          facts: [isGlob ? listed.facts.glob : listed.facts.load],
        });
      }
    }
  }
}
