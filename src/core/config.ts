import { parse as parseJson, type ParseError } from 'jsonc-parser';
import { parse as parseToml } from 'smol-toml';
import { ancestors, byCodeUnit, isOutside, join, relative } from './paths.ts';
import { type Checkout, trustKeys } from './trust.ts';
import type { ConfigFile, Environment, EnvSwitch, Scenario, Setting, SettingValue, ToolSpec, Trace } from './types.ts';

type Table = Record<string, unknown>;
interface Layer { label: string; table: Table }

export interface Config {
  get<T extends SettingValue>(setting: Setting<T>): T;
  /** The nearest config file whose list holds the entry. */
  sourceOf(setting: Setting<string[]>, entry: string): { label: string; fromUser: boolean };
  /** Reports an entry that honor cannot apply. */
  reject(setting: Setting<string[]>, entry: string): void;
  untrusted: boolean;
  /** Nearest directory holding a marker, or null. */
  markerRoot: string | null;
  notes: string[];
}

export function envFlag(env: Readonly<Record<string, string | undefined>>, vars?: EnvSwitch[]): string | null {
  if (!vars) return null;
  for (const entry of vars) {
    const chain = Array.isArray(entry) ? entry : [entry];
    const defined = chain.find((name) => env[name] !== undefined);
    if (defined === undefined) continue;
    const raw = env[defined]!;
    if (raw === '1' || raw.toLowerCase() === 'true') return defined;
  }
  return null;
}

const isTable = (value: unknown): value is Table => typeof value === 'object' && value !== null && !Array.isArray(value);

function parseFile(format: ConfigFile['format'], text: string): Table {
  if (format === 'toml') return parseToml(text, { integersAsBigInt: 'asNeeded' }) as Table;
  const errors: ParseError[] = [];
  const value: unknown = parseJson(text.replace(/^\ufeff/, ''), errors, { allowTrailingComma: true });
  if (errors.length > 0 || !isTable(value)) throw new Error('not a JSON object');
  return value;
}

function coerce<T extends SettingValue>(value: unknown, fallback: T): T | undefined {
  if (Array.isArray(fallback)) {
    return Array.isArray(value) && value.every((v) => typeof v === 'string') ? (value as T) : undefined;
  }
  if (typeof fallback === 'string') return typeof value === 'string' ? (value as T) : undefined;
  const number = typeof value === 'bigint' ? Number(value) : value;
  return typeof number === 'number' && Number.isInteger(number) && number >= 0 ? (number as T) : undefined;
}

function valueAt(table: Table, path: string[]): unknown {
  let at: unknown = table;
  for (const key of path) {
    if (!isTable(at) || !Object.hasOwn(at, key)) return undefined;
    at = at[key];
  }
  return at;
}

export function loadConfig(
  env: Environment,
  spec: ToolSpec,
  scenario: Scenario,
  configDir: string | null,
  checkout: Checkout | null,
  display: (path: string) => string,
  trace?: Trace,
): Config {
  const { fs } = env;
  const all = scenario.scope === 'all';
  const notes: string[] = [];
  const ignored = (path: string, problem: string, note: string, effect?: string): void => {
    if (notes.includes(note)) return;
    notes.push(note);
    trace?.config.push({ path, problem, note, ...(effect && { effect }) });
  };

  const read = (file: ConfigFile, path: string, label: string): Table | null => {
    if (fs.stat(path) !== 'file') return null;
    try {
      return parseFile(file.format, new TextDecoder().decode(fs.readFile(path)));
    } catch {
      ignored(label, 'could not be read', `${label} could not be read, so its settings were ignored. ${spec.name} itself may refuse to start.`);
      return null;
    }
  };

  // Files outside the project apply without trust, and decide what is trusted.
  const userLayers: Layer[] = [];
  const userPaths = new Set<string>();
  const inProject = (file: ConfigFile): boolean => file.at === 'walk' || file.at === 'ancestors' || file.at === 'launch-dir';
  for (const file of all ? spec.configFiles.filter((f) => !inProject(f)) : []) {
    if (envFlag(env.env, file.disabledByEnv)) continue;
    for (const found of locate(env, file, configDir)) {
      userPaths.add(found.path);
      const label = found.label ?? display(found.path);
      const table = read(file, found.path, label);
      if (table) userLayers.push({ label, table });
    }
  }

  const trust = new Map<string, string>();
  for (const { table } of spec.trust ? userLayers : []) {
    const entries = table[spec.trust!.table];
    if (!isTable(entries)) continue;
    for (const [key, entry] of Object.entries(entries)) {
      const level = isTable(entry) ? entry[spec.trust!.key] : undefined;
      if (typeof level === 'string') trust.set(key, level);
    }
  }
  const lookup = (key: string): string | undefined => {
    if (trust.has(key) || env.platform !== 'win32') return trust.get(key);
    const match = [...trust.keys()].sort(byCodeUnit).find((k) => k.toLowerCase() === key);
    return match === undefined ? undefined : trust.get(match);
  };
  const levelFor = (dirs: (string | null | undefined)[]): string | undefined => {
    if (trust.size === 0) return undefined;
    for (const dir of dirs) {
      for (const key of dir ? trustKeys(env, dir) : []) {
        const level = lookup(key);
        if (level !== undefined) return level;
      }
    }
    return undefined;
  };

  const resolve = <T extends SettingValue>(layers: Layer[], setting: Setting<T>): T => {
    const current = typeof setting.config === 'string' ? [setting.config] : setting.config;
    const path = setting.olderConfig && layers.every(({ table }) => valueAt(table, current) === undefined) ? setting.olderConfig : current;
    const values: T[] = [];
    for (const { label, table } of layers.toReversed()) {
      const raw = valueAt(table, path);
      if (raw === undefined) continue;
      const value = coerce(raw, setting.default);
      if (value !== undefined) {
        if (!setting.union) return value;
        values.unshift(value);
        continue;
      }
      const problem = `${path.join('.')} has the wrong type`;
      ignored(label, problem, `${path.join('.')} in ${label} has the wrong type and was ignored. ${spec.name} itself may refuse to start.`);
    }
    return values.length > 0 ? ([...new Set((values as string[][]).flat())] as T) : setting.default;
  };

  const { stop } = spec.walk;
  const markers = stop.at === 'marker' ? (Array.isArray(stop.markers) ? stop.markers : resolve(userLayers, stop.markers)) : [];
  const walk = ancestors(scenario.launchDir);
  const markerRoot = walk.find((dir) => markers.some((m) => fs.stat(join(dir, m)) !== null)) ?? null;
  // Config uses the stricter checkout test unless the markers were customised.
  const usesDefault = markers.length === 1 && markers[0] === '.git';
  const configRoot = (usesDefault ? checkout?.root : markerRoot) ?? scenario.launchDir;

  const projectLayers: Layer[] = [];
  const visible = (dirs: string[]) => dirs.filter((dir) => all || !isOutside(relative(scenario.root, dir))).reverse();
  const walkDirs = visible(walk.slice(0, walk.indexOf(configRoot) + 1));
  const ancestorDirs = visible(walk);
  for (const file of spec.configFiles.filter(inProject)) {
    if ((file.local && !all) || envFlag(env.env, file.disabledByEnv)) continue;
    const dirs = file.at === 'walk' ? walkDirs : file.at === 'ancestors' ? ancestorDirs : [scenario.launchDir];
    for (const dir of dirs) {
      for (const rel of pathsOf(file, env)) {
        const path = join(dir, rel);
        if (userPaths.has(path) || fs.stat(path) !== 'file') continue;
        const label = display(path);
        if (file.needsTrust && !all) {
          notes.push(`${label} was applied as if the project were trusted, because home files are not read in repo scope.`);
        } else if (file.needsTrust && levelFor([dir, configRoot, checkout?.trustRoot]) !== spec.trust?.trusted) {
          notes.push(`${label} was ignored because ${spec.name} does not trust this project yet.`);
          continue;
        }
        const table = read(file, path, label);
        if (table) projectLayers.push({ label, table });
      }
    }
  }

  const sourceOf: Config['sourceOf'] = (setting, entry) => {
    const path = typeof setting.config === 'string' ? [setting.config] : setting.config;
    const holds = ({ table }: Layer): boolean => {
      const value = valueAt(table, path);
      return Array.isArray(value) && value.includes(entry);
    };
    const project = projectLayers.findLast(holds);
    return { label: (project ?? userLayers.findLast(holds))?.label ?? '', fromUser: project === undefined };
  };

  const reject: Config['reject'] = (setting, entry) => {
    const { label } = sourceOf(setting, entry);
    const name = typeof setting.config === 'string' ? setting.config : setting.config.join('.');
    const short = JSON.stringify(entry.length > 60 ? `${entry.slice(0, 60)}...` : entry);
    ignored(label, `the pattern ${short} in ${name} is too complex for honor`, `The pattern ${short} in ${name} in ${label} is too complex for honor, so it was left out.`, 'was left out');
  };

  return {
    sourceOf,
    reject,
    get: (setting) => resolve(setting.userOnly ? userLayers : [...userLayers, ...projectLayers], setting),
    untrusted: spec.trust !== undefined && levelFor([scenario.launchDir, checkout?.trustRoot]) === spec.trust.untrusted,
    markerRoot,
    notes,
  };
}

const pathsOf = (file: ConfigFile, env: Environment): string[] =>
  typeof file.path === 'string' ? [file.path] : Array.isArray(file.path) ? file.path : [file.path[env.platform]];

function locate(env: Environment, file: ConfigFile, configDir: string | null): { path: string; label?: string }[] {
  const out: { path: string; label?: string }[] = [];
  for (const raw of pathsOf(file, env)) {
    if (file.at !== 'system') {
      if (configDir) out.push({ path: join(configDir, raw) });
      continue;
    }
    let missing = false;
    const path = raw.replace(/%(\w+)%/g, (_, name: string) => {
      const value = env.env[name];
      if (!value) missing = true;
      return (value ?? '').replaceAll('\\', '/');
    });
    if (!missing) out.push({ path: join('/', path), label: raw });
  }
  return out;
}
