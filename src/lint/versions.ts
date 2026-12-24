/** Read-only detection of installed tool versions (HN902). Reads package manifests only; never runs a program. */
import { join } from '../core/paths.ts';
import type { Environment, ToolSpec } from '../core/types.ts';
import type { Diagnostic } from './types.ts';

const PACKAGES: Record<string, string> = {
  claude: '@anthropic-ai/claude-code',
  codex: '@openai/codex',
  opencode: '@opencode/cli',
};

const SEMVER = /^v?(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/;

function compare(a: string, b: string): number {
  const x = SEMVER.exec(a)!.slice(1, 4).map(Number);
  const y = SEMVER.exec(b)!.slice(1, 4).map(Number);
  for (let i = 0; i < 3; i++) if (x[i]! !== y[i]!) return x[i]! - y[i]!;
  return 0;
}

function manifest(env: Environment, path: string): { name?: unknown; version?: unknown } | null {
  try {
    if (env.fs.stat(path) !== 'file') return null;
    const data: unknown = JSON.parse(new TextDecoder().decode(env.fs.readFile(path)));
    return typeof data === 'object' && data !== null ? data : null;
  } catch {
    return null;
  }
}

function versionOf(env: Environment, path: string, name: string | null): string | null {
  const m = manifest(env, path);
  if (!m || typeof m.version !== 'string' || !SEMVER.test(m.version)) return null;
  if (name !== null && m.name !== undefined && m.name !== name) return null;
  return m.version.replace(/^v/, '');
}

export function detectInstalledVersions(env: Environment, specs: ToolSpec[]): Map<string, string> {
  const found = new Map<string, string>();
  const dirs = (env.env.PATH ?? '')
    .split(env.platform === 'win32' ? ';' : ':')
    .map((d) => d.trim().replace(/\\/g, '/'))
    .filter((d) => d !== '' && /^(?:[A-Za-z]:)?\//.test(d));
  for (const spec of specs) {
    try {
      if (spec.id === 'pi') {
        if (env.home === null) continue;
        const root = join(env.home, '.pi/agent/install/releases');
        const names = env.fs.readdir(root).filter((e) => e.kind === 'dir' && SEMVER.test(e.name)).map((e) => e.name);
        names.sort(compare);
        const top = names.at(-1);
        if (top !== undefined) found.set('pi', top.replace(/^v/, ''));
        continue;
      }
      const pkg = PACKAGES[spec.id];
      if (!pkg) continue;
      for (const dir of dirs) {
        const version =
          versionOf(env, join(dir, `node_modules/${pkg}/package.json`), pkg) ??
          versionOf(env, join(dir, `../lib/node_modules/${pkg}/package.json`), pkg) ??
          versionOf(env, join(dir, 'package.json'), pkg);
        if (version !== null) {
          found.set(spec.id, version);
          break;
        }
      }
    } catch {
      // unreadable: skip
    }
  }
  return found;
}

export function versionDiagnostics(env: Environment, specs: ToolSpec[], confirmed?: Record<string, string[]>): Diagnostic[] {
  const out: Diagnostic[] = [];
  const found = detectInstalledVersions(env, specs);
  for (const spec of specs) {
    const version = found.get(spec.id);
    if (version === undefined || version === spec.verified.version) continue;
    if (confirmed?.[spec.id]?.includes(version)) continue;
    out.push({
      rule: 'HN902',
      name: 'version-drift',
      severity: 'info',
      assumptions: [],
      loss: false,
      tools: [spec.id],
      path: spec.name,
      line: null,
      message: `${spec.name} ${version} is installed; honor was verified against ${spec.verified.version}, so this report may differ from what the tool does.`,
      next: `Check the changelog of ${spec.name}, or list ${version} as confirmed for ${spec.id} in the honor config.`,
    });
  }
  return out;
}
