/**
 * Compares honor with the loader that ships inside the Grok Build app, formerly Cursor. The app sends its prompts to
 * its own servers, so there is no prompt to look at; this checks which files the app collects, how it says they apply
 * and what text it keeps of them.
 *
 * The loader is a class in the bundle of the app's agent extension, which does not export it. The bundle is read,
 * changed in memory so that it hands the class over, and run with an empty stand-in for the editor. Nothing of the
 * app is started or written to. A new version may need the patterns below adjusted; they fail with a message.
 *
 * Offline: a rule without frontmatter. The loader leaves it out, and honor says that only an @-mention adds it.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { dirname, join } from 'node:path';
import { toSlash } from '../src/cli/node-fs.ts';
import { grokBuild } from '../src/specs/grok-build.ts';
import { loaderBody } from './drift-core.ts';
import { conform } from './run.ts';

interface Rule { fullPath: string; content: string; type?: { type?: { case?: string } } }
interface Handed {
  Loader: new (context: unknown, git: unknown, root: string, nested: boolean, thirdParty: () => boolean) => {
    getAllCursorRules(context: unknown): Promise<Rule[]>;
    dispose(): void;
  };
  context(): unknown;
  useRipgrep(path: string): void;
}

const places = [
  process.env.GROK_BUILD_APP,
  'C:/Program Files/cursor/resources/app',
  join(process.env.LOCALAPPDATA ?? '', 'Programs/cursor/resources/app'),
  '/Applications/Cursor.app/Contents/Resources/app',
  '/usr/share/cursor/resources/app',
];
const app = places.find((path) => path && existsSync(join(path, 'package.json')));
if (!app) throw new Error('the Grok Build app was not found; set GROK_BUILD_APP to its resources/app folder');

function handOver(): Handed {
  const file = join(app!, 'extensions/cursor-agent-exec/dist/main.js');
  const source = readFileSync(file, 'utf8');
  const find = (what: string, pattern: RegExp, from = 0): RegExpExecArray => {
    const found = pattern.exec(source.slice(from));
    if (!found) throw new Error(`${what} was not found in ${file}`);
    return found;
  };
  const at = loaderBody(source);
  if (at === null) throw new Error(`the loader was not found in ${file}`);
  const context = find('its context', /\(0,[\w$]+\.[\w$]+\)\(\)(?=,[\w$]+=[\w$]+\([\w$]+,\(0,[\w$]+\.[\w$]+\)\([\w$]+\.withName\("LocalCursorRulesService)/, at)[0];
  const ripgrep = find('the ripgrep setting', /(\(0,[\w$]+\.[\w$]+\))\([\w$]+\)(?=;const [\w$]+=\{rgPath:)/)[1]!;
  const hook = `static{handOver({Loader:this,context:()=>${context},useRipgrep:(p)=>${ripgrep}(p)})}`;

  const nothing: unknown = new Proxy(function () { /* stands in for anything */ }, {
    get: (_, key) => (key === Symbol.toPrimitive ? () => '' : key === 'then' ? undefined : nothing),
    apply: () => nothing,
    construct: () => ({}),
  });
  const own = createRequire(file);
  const load = (id: string): unknown => (id === 'vscode' ? nothing : isBuiltin(id) ? process.getBuiltinModule(id) : own(id));
  let handed: Handed | null = null;
  const module = { exports: {} };
  new Function('exports', 'require', 'module', '__filename', '__dirname', 'handOver', source.slice(0, at) + hook + source.slice(at))(
    module.exports, load, module, file, dirname(file), (given: Handed) => { handed = given; },
  );
  const found = handed as Handed | null;
  if (typeof found?.Loader.prototype.getAllCursorRules !== 'function') throw new Error(`the class found in ${file} is not the loader`);
  return found;
}

const { Loader, context, useRipgrep } = handOver();
const packages = join(app, 'node_modules/@cursor');
const program = process.platform === 'win32' ? 'rg.exe' : 'rg';
useRipgrep(readdirSync(packages).map((name) => join(packages, name, 'bin', program)).find((path) => existsSync(path))!);

/** The loader's name for how a rule applies, for each of honor's reasons. */
const kindOf = (code: string): string => {
  if (code === 'glob-match' || code === 'needs-target' || code === 'glob-no-match') return 'fileGlobbed';
  if (code === 'agent-decides') return 'agentFetched';
  return code === 'manual-only' ? 'manuallyAttached' : 'global';
};
/** The order in the prompt is not known (A-CU-4), so both sides are sorted. The loader trims rules, and names a cut in the text. */
const show = (rules: { path: string; kind: string; text: string | null }[]): string => rules
  .map(({ path, kind, text }) => `${path} ${kind}${text === null ? '' : `\n${text.replace(/\n\n\[truncated: [^\n]*\]$/, '').trim()}`}`)
  .sort().join('\n----\n');

/** Files that only wait to load. honor has no text for them, so the loader's is left out as well. */
const waits = new Set<string>();
await conform({
  spec: grokBuild,
  parallel: 1,
  installed: null,
  version: async () => JSON.parse(readFileSync(join(app, 'product.json'), 'utf8')).version,
  expected(loaded, { units }) {
    waits.clear();
    const texts = new Map(loaded.map((l) => [l.unit, l]));
    return show(units.filter((u) => u.status !== 'DROPPED' || u.reason.code === 'glob-no-match').map((unit) => {
      const known = texts.get(unit);
      if (!known) waits.add(unit.path);
      return { path: unit.path, kind: kindOf(unit.reason.code), text: known?.text ?? null };
    }));
  },
  async actual({ base, repo, home, cwd }) {
    const git = {
      exec: async () => {
        if (!statSync(join(repo, '.git'), { throwIfNoEntry: false })) throw new Error('not a git repository');
        return { stdout: repo, stderr: '' };
      },
    };
    const loader = new Loader(context(), git, cwd, true, () => true);
    const rules = await loader.getAllCursorRules(context());
    loader.dispose();
    // The walk goes on above the scratch folder, where this machine may have files of its own.
    return show(rules.filter((r) => r.fullPath.startsWith(base) && r.content.trim() !== '').map((r) => {
      const path = toSlash(r.fullPath);
      const [inRepo, inHome] = [`${toSlash(repo)}/`, `${toSlash(home)}/`];
      const name = path.startsWith(inRepo) ? path.slice(inRepo.length) : `~/${path.slice(inHome.length)}`;
      return { path: name, kind: r.type?.type?.case ?? 'none', text: waits.has(name) ? null : r.content };
    }));
  },
});
process.exit();
