import type { Candidates } from './candidates.ts';
import { gitignored } from './file-index.ts';
import { findImports } from './markdown.ts';
import { join, parent, relative } from './paths.ts';
import type { Placing } from './placing.ts';
import { spelled } from './spelling.ts';
import { decode, lineFinder } from './text.ts';
import type { FactId, ReasonCode, Slot } from './types.ts';
import { type Arrival, type Found, NOTHING, type Params, type Waiting, type Work } from './work.ts';

/** Follows imports. Files with patterns go to `byPattern`. */
export function followImports(
  { env, spec, scenario: { root, launchDir }, all, within, display, identity, follow, trace, shared }: Work,
  { read }: Candidates,
  { reported, placed, ruledOut, drop, place }: Placing,
  byPattern: Waiting[],
) {
  const { fs } = env;

  /** In repo scope a file that git leaves out counts as missing, so that the answer is the one a fresh checkout gives. */
  const notInCheckout = ((): ((path: string) => boolean) => {
    if (all) return () => false;
    if (shared) return shared.notInCheckout;
    const { folder, file } = gitignored(fs, root);
    return folder(relative(root, launchDir)) ? () => false : file;
  })();

  /** Imports that wait for approval. They count only if nothing else loads the file. */
  const waiting: (() => void)[] = [];

  const placeWithImports = (slot: Slot, file: Found, how: Arrival): void => {
    if (place(slot, file, how)) placeImports(slot, file, how, 1);
  };

  const placeImports = (slot: Slot, file: Found, how: Arrival, hop: number): void => {
    const rules = spec.imports;
    // A file that waits for a matching path gets here before it is placed.
    if (!rules || !slot.imports || !file.bytes || ruledOut(slot, file)) return;
    const refs = findImports(file.cleaned.text, () => trace?.tooDeep.push(display(file.path)));
    if (refs.length === 0) return;
    const lineOf = lineFinder(decode(file.bytes), file.cleaned.removed);
    const done = new Set<string>();
    // In a linked file, paths start from the folder that the link leads to.
    const from = follow(file.path);
    for (const ref of refs) {
      const asked = resolveImport(from, ref.path);
      if (asked === null) continue;
      const found = fs.stat(asked);
      const leftOut = found !== 'dir' && within(root, asked) && notInCheckout(relative(root, asked));
      const kind = leftOut ? null : found;
      const path = kind === 'file' ? spelled(fs, asked) : asked;
      if (done.has(path)) continue;
      done.add(path);
      const importedFrom = { path: display(file.path), line: lineOf(ref.offset), hop };
      if (kind === 'file') trace?.imports.push({ from: importedFrom.path, to: display(path), line: importedFrom.line });
      const child: Found = kind === 'file' ? read(slot, path) : { path, bytes: null, cleaned: NOTHING, blank: false, oversize: false, patterns: null };
      const skip = (code: ReasonCode, params: Params, fact: FactId): void => {
        if (!placed.has(identity(path)) && !reported.has(path)) drop(slot, child, 'import', code, params, [fact], importedFrom);
      };
      const ending = /[^/]\.([^./]*)$/.exec(path)?.[1]!.toLowerCase();
      const readable = ending === undefined || rules.endings.includes(ending);
      // Another machine may have other text there, so in repo scope nothing depends on what the file says.
      const foreign = !all && !within(root, path);
      if (kind !== 'file') {
        // Most `@words` in prose are not file names, so only plausible paths are reported.
        const plausible = ending !== undefined ? readable : /^(\.\.?\/|~\/|\/)/.test(ref.path);
        if (kind === null && plausible) skip(leftOut ? 'gitignored' : 'missing', {}, rules.facts.missing);
      } else if (hop > rules.maxHops) {
        skip('too-deep', { max: rules.maxHops }, rules.facts.tooDeep);
      } else if (!readable) {
        skip('file-type', { ending }, rules.facts.fileType);
      } else if (!child.bytes) {
        skip('unreadable', {}, rules.facts.load);
      } else if (child.oversize) {
        skip('oversize', { max: spec.maxFileBytes!.max }, spec.maxFileBytes!.fact);
      } else if (!child.blank || foreign) {
        const outside = how.scope !== 'user' && !fromUser.has(file.path) && !within(launchDir, path);
        const next: Arrival = { ...how, scope: 'import', code: 'imported', params: {}, facts: [rules.facts.load] };
        if (fromUser.has(file.path) || how.scope === 'user') fromUser.add(path);
        const arrive = (arrival: Arrival): void => {
          if (slot.patterns && child.patterns && arrival.base) {
            byPattern.push({ slot, file: child, scope: 'import', base: arrival.base, importedFrom });
            // As with a rule, what it imports does not wait for a matching file.
            if (!foreign) placeImports(slot, child, arrival, hop + 1);
            return;
          }
          if (place(slot, child, arrival, importedFrom) && !foreign) placeImports(slot, child, arrival, hop + 1);
        };
        if (!outside || how.code === 'needs-approval') arrive(outside ? { ...next, code: 'needs-approval', facts: how.facts } : next);
        else waiting.push(() => arrive({ ...next, status: 'CONDITIONAL', code: 'needs-approval', facts: [rules.facts.approval] }));
      }
    }
  };
  const fromUser = new Set<string>();

  function resolveImport(from: string, path: string): string | null {
    if (path.includes('\\')) return null;
    if (path.startsWith('~/')) return env.home && all ? join(env.home, path.slice(2)) : null;
    return join(parent(from)!, path);
  }

  const waitForApproval = (slot: Slot, file: Found, how: Arrival): void => {
    waiting.push(() => placeWithImports(slot, file, how));
  };

  /** To be called when everything else is placed. */
  const placeWaiting = (): void => {
    for (let next = waiting.shift(); next; next = waiting.shift()) next();
  };

  return { placeImports, placeWithImports, waitForApproval, placeWaiting, notInCheckout };
}
