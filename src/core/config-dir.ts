import { join } from './paths.ts';
import type { Environment, Scenario, ToolSpec } from './types.ts';

/** Where a path in a result is on disk. */
export function absolutePath(env: Environment, spec: ToolSpec, scenario: Scenario, path: string): string {
  const { configDir, configLabel } = findConfigDir(env, spec, scenario);
  if (configDir && path.startsWith(`${configLabel}/`)) return join(configDir, path.slice(configLabel.length + 1));
  if (env.home && scenario.scope === 'all' && path.startsWith('~/')) return join(env.home, path.slice(2));
  return join(scenario.root, path);
}

export function findConfigDir(env: Environment, spec: ToolSpec, scenario: Scenario): { configDir: string | null; configLabel: string } {
  const none = { configDir: null, configLabel: '' };
  if (scenario.scope === 'repo') return none;
  const resolveEnv = (value: string): string => {
    const path = env.platform === 'win32' ? value.replaceAll('\\', '/') : value;
    return path.startsWith('~/') && env.home ? join(env.home, path.slice(2)) : join(path, '.');
  };
  const custom = spec.configDir.env ? env.env[spec.configDir.env] : undefined;
  if (custom) return { configDir: resolveEnv(custom), configLabel: `$${spec.configDir.env}` };
  if (spec.configDir.xdgSubdir && env.env.XDG_CONFIG_HOME) {
    return {
      configDir: join(resolveEnv(env.env.XDG_CONFIG_HOME), spec.configDir.xdgSubdir),
      configLabel: `$XDG_CONFIG_HOME/${spec.configDir.xdgSubdir}`,
    };
  }
  if (!env.home) return none;
  return { configDir: join(env.home, spec.configDir.default.replace(/^~\//, '')), configLabel: spec.configDir.default };
}
