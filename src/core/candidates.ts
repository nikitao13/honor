import { envFlag } from './config.ts';
import { patternEntries, patternsFrom, readFrontmatter } from './frontmatter.ts';
import { basename, byCodeUnit, join, relative } from './paths.ts';
import { spelled } from './spelling.ts';
import { clean, decode } from './text.ts';
import type { Environment, Slot } from './types.ts';
import { type Found, NOTHING, type Picked, type Work } from './work.ts';

export type Candidates = ReturnType<typeof findCandidates>;

/** Reads files, and chooses between those that compete for one slot. */
export function findCandidates({ env, spec, config, home, unusedDir, within, display, realPath, trace }: Work) {
  const { fs } = env;
  const { notes } = config;

  const cache = new Map<string, Found>();
  const read = (slot: Slot, path: string): Found => {
    const known = cache.get(`${slot.id}\n${path}`);
    if (known) return known;
    let bytes: Uint8Array | null = null;
    try {
      bytes = fs.readFile(path);
    } catch { /* reported as unreadable */ }
    const cleaned = bytes ? clean(bytes, slot.clean ?? {}) : NOTHING;
    if (cleaned.tooDeep) trace?.tooDeep.push(display(path));
    const file: Found = {
      path,
      bytes,
      cleaned,
      blank: bytes !== null && cleaned.blank,
      oversize: bytes !== null && spec.maxFileBytes !== undefined && bytes.length > spec.maxFileBytes.max,
      patterns: null,
    };
    if (bytes && slot.patterns) {
      const { key, gate } = slot.patterns;
      const { fields } = readFrontmatter(decode(bytes).replace(/^\ufeff/, ''));
      const value = Object.hasOwn(fields, key) ? fields[key] : undefined;
      if (!gate) {
        file.patterns = patternsFrom(value);
      } else if (fields[gate.key] !== true) {
        // A pattern that covers everything still waits for a file to be read.
        file.patterns = patternsFrom(value) ?? (patternEntries(value).length > 0 ? ['**'] : null);
        const described = typeof fields[gate.descriptionKey] === 'string' && (fields[gate.descriptionKey] as string).trim() !== '';
        if (!file.patterns) file.hold = described ? 'agent-decides' : 'manual-only';
      }
    }
    if (bytes && slot.trigger) {
      const { key, values, textOnly } = slot.trigger;
      const { fields } = readFrontmatter(decode(bytes).replace(/^\ufeff/, ''), slot.clean?.frontmatter === 'own-lines');
      const value = fields[key];
      const known = typeof value === 'string' && Object.hasOwn(values, value) && !textOnly.some((k) => typeof fields[k] === 'object' && fields[k] !== null);
      const effect = known ? values[value]! : 'no-trigger';
      if (effect !== 'always') file.hold = effect;
    }
    cache.set(`${slot.id}\n${path}`, file);
    return file;
  };

  const pick = (slot: Slot, names: string[], dir: string): Picked => {
    const picked: Picked = { winner: null, others: [], absent: [] };
    const seen = new Map<string, string>();
    const disabledFlag = envFlag(env.env, slot.disableNamesByEnv?.vars);
    const disabledNames = disabledFlag ? new Set(slot.disableNamesByEnv!.names) : null;
    for (const name of names) {
      const asked = name.startsWith('~/') ? (home ? join(home, name.slice(2)) : null) : join(dir, name);
      if (asked === null || within(unusedDir, asked)) continue;
      const kind = fs.stat(asked);
      // Tools ask for one file in different spellings. The one on disk makes it the same file in all of them.
      const path = kind === 'file' ? spelled(fs, asked) : asked;
      if (kind === null && !picked.winner && !disabledNames?.has(name)) picked.absent.push(path);
      if (kind !== 'file') continue;
      // On a disk that ignores case, two spellings find the same file.
      const same = seen.get(path.toLowerCase());
      if (same !== undefined && same === realPath(path)) continue;
      seen.set(path.toLowerCase(), realPath(path));

      const file = read(slot, path);
      if (disabledNames?.has(name)) {
        picked.others.push({ file, code: 'disabled', params: { env: disabledFlag! }, fact: slot.disableNamesByEnv!.fact });
      } else if (file.oversize && !picked.winner) {
        picked.others.push({ file, code: 'oversize' });
      } else if (picked.winner) {
        const code = !picked.winner.blank ? 'overridden' : file.blank ? 'blank' : 'blank-shadow';
        picked.others.push({ file, code });
      } else if ((slot.accept !== 'exists' && !file.bytes) || (slot.accept === 'non-blank' && file.blank)) {
        picked.others.push({ file, code: file.bytes ? 'blank' : 'unreadable' });
      } else {
        picked.winner = file;
      }
    }
    return picked;
  };

  /** Every file with the slot's ending below its folder, in path order. */
  const filesIn = (folder: string, { ending, flat, except }: NonNullable<Slot['folder']>): { files: string[]; absent: string[] } => {
    const files: string[] = [];
    const absent: string[] = [];
    const visited = new Set<string>();
    const visit = (dir: string): void => {
      const real = realPath(dir);
      if (visited.has(real)) return;
      visited.add(real);
      for (const { name } of list(dir).sort((a, b) => byCodeUnit(a.name, b.name))) {
        const path = join(dir, name);
        const kind = fs.stat(path);
        const endsRight = name.endsWith(ending) && !except?.includes(name);
        if (kind === 'dir') {
          if (!flat) visit(path);
        } else if (kind === 'file' && endsRight) files.push(path);
        // A link to nothing. Without an ending it was probably meant to be a folder.
        else if (kind === null && (endsRight || (!flat && !name.includes('.')))) absent.push(path);
      }
    };
    const kind = fs.stat(folder);
    if (kind === 'dir') visit(folder);
    else if (kind === null) absent.push(folder);
    return { files, absent };
  };

  const list = (dir: string, unlisted?: string[]): ReturnType<typeof fs.readdir> => {
    try {
      return fs.readdir(dir);
    } catch {
      unlisted?.push(dir);
      notes.push(`${display(dir) || '.'} could not be listed, so files below it were not checked.`);
      return [];
    }
  };

  const namesOf = new Map(
    [...spec.user, ...spec.slots].map((slot) => [slot, slotNames(env, slot, config.get, notes)] as const),
  );
  /** One result per independent choice: a folder slot takes every file. */
  const choose = (slot: Slot, dir: string): Picked[] => {
    if (!slot.folder) return [pick(slot, namesOf.get(slot)!, dir)];
    const { path } = slot.folder;
    const base = path.startsWith('~/') ? home : dir;
    if (base === null) return [];
    const folder = join(base, path.replace(/^~\//, ''));
    if (within(unusedDir, folder)) return [];
    const { files, absent } = filesIn(folder, slot.folder);
    if (slot.folder.diskOrder && files.length > 1) {
      notes.push(`Files in ${display(folder)} load in the order the disk lists them, which honor cannot see. They are shown sorted by name, and the real order may differ.`);
    }
    return [...files.map((file) => pick(slot, [relative(folder, file)], folder)), { winner: null, others: [], absent }];
  };

  /** The file that a slot of names takes in a folder, whatever the settings turn off. */
  const pickNamed = (slot: Slot, dir: string): Picked => pick(slot, namesOf.get(slot)!, dir);

  return { read, list, choose, pickNamed, namesOf: (slot: Slot): string[] => namesOf.get(slot)! };
}

/** Configured names must be plain file names; anything else is ignored. */
function slotNames(env: Environment, slot: Slot, get: (s: NonNullable<Slot['extraNames']>) => string[], notes: string[]): string[] {
  const names = [...slot.names];
  for (const name of slot.extraNames ? get(slot.extraNames) : []) {
    if (name === '' || names.includes(name)) continue;
    const invalid = name === '.' || basename(name) !== name || name === '..' || name.includes('\0');
    if (invalid || (env.platform === 'win32' && /[\\:]/.test(name))) {
      notes.push(`${slot.extraNames!.config} entry ${JSON.stringify(name)} is not a file name and is ignored.`);
    } else {
      names.push(name);
    }
  }
  return names;
}
