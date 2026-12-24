import { parse } from 'smol-toml';
import { ancestors, byCodeUnit, isOutside, join, relative } from './paths.ts';
import { findCheckout, trustKeys } from './trust.ts';
import type { ConfigFile, Environment, Scenario, Setting, ToolSpec } from './types.ts';

type Table = Record<string, unknown>;

export interface Config {
  get<T extends number | string[]>(setting: Setting<T>): T;
  untrusted: boolean;
  /** Nearest directory holding a marker, or null. */
  markerRoot: string | null;
  notes: string[];
}

const isTable = (value: unknown): value is Table => typeof value === 'object' && value !== null && !Array.isArray(value);

function coerce<T extends number | string[]>(value: unknown, fallback: T): T | undefined {
  if (Array.isArray(fallback)) {
    return Array.isArray(value) && value.every((v) => typeof v === 'string') ? (value as T) : undefined;
  }
  const number = typeof value === 'bigint' ? Number(value) : value;
  return typeof number === 'number' && Number.isInteger(number) && number >= 0 ? (number as T) : undefined;
}

export function loadConfig(
  env: Environment,
  spec: ToolSpec,
  scenario: Scenario,
  configDir: string | null,
  display: (path: string) => string,
): Config {
  const { fs } = env;
  const all = scenario.scope === 'all';
  const notes: string[] = [];

  const read = (path: string, label: string): Table | null => {
    if (fs.stat(path) !== 'file') return null;
    try {
      return parse(new TextDecoder().decode(fs.readFile(path)), { integersAsBigInt: 'asNeeded' }) as Table;
    } catch {
      notes.push(`${label} could not be read, so its settings were ignored. ${spec.name} itself may refuse to start.`);
      return null;
    }
  };

  // Files outside the project apply without trust, and decide what is trusted.
  const userLayers: { label: string; table: Table }[] = [];
  const userPaths = new Set<string>();
  for (const file of all ? spec.configFiles.filter((f) => !f.needsTrust) : []) {
    const found = locate(env, file, configDir);
    if (!found) continue;
    userPaths.add(found.path);
    const label = found.label ?? display(found.path);
    const table = read(found.path, label);
    if (table) userLayers.push({ label, table });
  }

  const trust = new Map<string, string>();
  for (const { table } of userLayers) {
    const entries = table[spec.trust.table];
    if (!isTable(entries)) continue;
    for (const [key, entry] of Object.entries(entries)) {
      const level = isTable(entry) ? entry[spec.trust.key] : undefined;
      if (typeof level === 'string') trust.set(key, level);
    }
  }
  const lookup = (key: string): string | undefined => {
    if (trust.has(key) || env.platform !== 'win32') return trust.get(key);
    const match = [...trust.keys()].sort(byCodeUnit).find((k) => k.toLowerCase() === key);
    return match === undefined ? undefined : trust.get(match);
  };
  const levelFor = (dirs: (string | null | undefined)[]): string | undefined => {
    for (const dir of dirs) {
      for (const key of dir ? trustKeys(env, dir) : []) {
        const level = lookup(key);
        if (level !== undefined) return level;
      }
    }
    return undefined;
  };

  const resolve = <T extends number | string[]>(layers: typeof userLayers, setting: Setting<T>): T => {
    for (const { label, table } of layers.toReversed()) {
      if (!Object.hasOwn(table, setting.config)) continue;
      const value = coerce(table[setting.config], setting.default);
      if (value !== undefined) return value;
      const note = `${setting.config} in ${label} has the wrong type and was ignored. ${spec.name} itself may refuse to start.`;
      if (!notes.includes(note)) notes.push(note);
    }
    return setting.default;
  };

  const markers = resolve(userLayers, spec.walk.markers);
  const markerRoot = ancestors(scenario.launchDir).find((dir) => markers.some((m) => fs.stat(join(dir, m)) !== null)) ?? null;
  const checkout = findCheckout(env, scenario.launchDir);
  // Config uses the stricter checkout test unless the markers were customised.
  const usesDefault = markers.length === 1 && markers[0] === '.git';
  const configRoot = (usesDefault ? checkout?.root : markerRoot) ?? scenario.launchDir;

  const projectLayers: typeof userLayers = [];
  const walk = ancestors(scenario.launchDir);
  const dirs = walk
    .slice(0, walk.indexOf(configRoot) + 1)
    .filter((dir) => all || !isOutside(relative(scenario.root, dir)))
    .reverse();
  for (const file of spec.configFiles.filter((f) => f.needsTrust)) {
    for (const dir of dirs) {
      const path = join(dir, pathOf(file, env));
      if (userPaths.has(path) || fs.stat(path) !== 'file') continue;
      const label = display(path);
      if (!all) {
        notes.push(`${label} was applied as if the project were trusted, because home files are not read in repo scope.`);
      } else if (levelFor([dir, configRoot, checkout?.trustRoot]) !== spec.trust.trusted) {
        notes.push(`${label} was ignored because ${spec.name} does not trust this project yet.`);
        continue;
      }
      const table = read(path, label);
      if (table) projectLayers.push({ label, table });
    }
  }

  return {
    get: (setting) => resolve(setting.userOnly ? userLayers : [...userLayers, ...projectLayers], setting),
    untrusted: levelFor([scenario.launchDir, checkout?.trustRoot]) === spec.trust.untrusted,
    markerRoot,
    notes,
  };
}

const pathOf = (file: ConfigFile, env: Environment): string =>
  typeof file.path === 'string' ? file.path : file.path[env.platform];

function locate(env: Environment, file: ConfigFile, configDir: string | null): { path: string; label?: string } | null {
  const raw = pathOf(file, env);
  if (file.at !== 'system') return configDir ? { path: join(configDir, raw) } : null;
  let missing = false;
  const path = raw.replace(/%(\w+)%/g, (_, name: string) => {
    const value = env.env[name];
    if (!value) missing = true;
    return (value ?? '').replaceAll('\\', '/');
  });
  return missing ? null : { path: join('/', path), label: raw };
}
