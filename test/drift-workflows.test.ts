import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { parse } from 'yaml';
import { AGY_PACKAGES, agyLatest, agyPackage, agyVersion, ANTIGRAVITY_APP, antigravityApp, CURSOR_BUILDS, cursorBuild, failing, loaderBody, parseRun, settle } from '../conformance/drift-core.ts';
import { specs } from '../src/specs/index.ts';

const run = (rows: string[]) => parseRun(['T 1.0.0; spec verified against 1.0.0', ...rows, '1 same, 0 different or failed, 0 skipped'].join('\n'));

describe('fixtures that differ from honor at the verified version', () => {
  test('are the DIFFERS and FAILED ones', () => {
    expect(failing(run(['same     a', 'skipped  b', 'DIFFERS  x', '    d', 'FAILED   y', '    c']))).toEqual(['c', 'd']);
  });
  test('one that passes on a second run does not count', () => {
    const first = run(['DIFFERS  x', '    a', 'DIFFERS  x', '    b', 'same     c']);
    const second = run(['same     a', 'FAILED   y', '    b', 'DIFFERS  x', '    c']);
    expect(failing(settle(first, second))).toEqual(['b']);
    expect(settle(first, second).results.get('c')).toBe('same');
  });
});

describe('the app download', () => {
  const commit = '5bc9968f8fd296fb222e9752a5194c9ae05aa76c';
  const url = `https://downloads.cursor.com/production/${commit}/linux/x64/deb/amd64/deb/cursor_3.36.4_amd64.deb`;

  test('reads the version from the address the newest build redirects to', () => {
    expect(cursorBuild(url)).toEqual({ version: '3.36.4', url });
  });
  test('rejects any other address', () => {
    expect(() => cursorBuild(url.replace('downloads.cursor.com', 'example.com'))).toThrow(/not a build/);
    expect(() => cursorBuild('')).toThrow(/not a build/);
  });
  test('the verified version has a known build', () => {
    const { version } = specs.find((s) => s.id === 'grok-build')!.verified;
    expect(CURSOR_BUILDS[version]).toMatch(/^[0-9a-f]{40}$/);
  });
});

describe('the loader in the app bundle', () => {
  const other = 'class U{constructor(e,t){this.gitExecutor=e,this.gitIgnoreMapping=t}}';
  const body = 'async load(e){return x(e.withName("LocalCursorRulesService.load"))}}';
  test.each([
    ['3.36', 'constructor(e,t,r,c=process.platform,l){this.gitExecutor=t,this.rootDirectory=r}'],
    ['3.37, where a parameter defaults to a function', 'constructor(e,t,r,c=process.platform,l,u=()=>J_){this.gitExecutor=t,this.rootDirectory=r}'],
    ['a build with any other parameters', 'static n=1;constructor({a:e}={},t=(e)=>f(g(e),")"),r=Promise.resolve()){this.rootDirectory=r,this.gitExecutor=t}'],
    ['a build without a constructor', ''],
  ])('is found in %s', (_, constructor) => {
    expect(loaderBody(`${other}class kb{${constructor}${body}${other}`)).toBe(other.length + 'class kb{'.length);
  });
  test('is found when it extends another class', () => {
    expect(loaderBody(`${other}class kb extends a.b{${body}`)).toBe(other.length + 'class kb extends a.b{'.length);
  });
  test('is not taken for another class', () => {
    expect(loaderBody(other)).toBeNull();
  });
});

describe('the agy download', () => {
  test('reads the version from the address the newest release redirects to', () => {
    expect(agyVersion(agyLatest.replace('latest', 'tag/1.6.4'))).toBe('1.6.4');
  });
  test('rejects any other address', () => {
    expect(() => agyVersion('https://example.com/releases/tag/1.6.4')).toThrow(/not a release/);
    expect(() => agyVersion('')).toThrow(/not a release/);
  });
  test('the verified version has a known checksum', () => {
    const { version } = specs.find((s) => s.id === 'antigravity')!.verified;
    expect(AGY_PACKAGES[version]).toMatch(/^[0-9a-f]{64}$/);
    expect(agyPackage(version)).toContain(`/${version}/`);
  });
});

describe('the Antigravity app download', () => {
  const url = 'https://storage.googleapis.com/antigravity-public/antigravity-hub/2.43.1-4643048328658944/linux-x64/Antigravity.AppImage';
  const sha512 = `${'A'.repeat(86)}==`;
  const feed = (address: string, sum = sha512) => `version: 2.43.1\nfiles:\n  - url: ${address}\n    sha512: ${sum}\n    size: 1\npath: Antigravity.AppImage\nsha512: ${sum}\n`;

  test('reads the newest build and its checksum from the update feed', () => {
    expect(antigravityApp(feed(url))).toEqual({ version: '2.43.1', url, algorithm: 'sha512', sum: sha512 });
  });
  test('rejects any other address, and a build without a checksum', () => {
    expect(() => antigravityApp(feed(url.replace('storage.googleapis.com', 'example.com')))).toThrow(/not a build/);
    expect(() => antigravityApp(feed(url.replace('2.43.1-', '2.43.2-')))).toThrow(/not a build/);
    expect(() => antigravityApp(feed(url, 'short'))).toThrow(/not a build/);
    expect(() => antigravityApp('')).toThrow(/not a build/);
  });
  test('the verified version has a known checksum', () => {
    expect(ANTIGRAVITY_APP.url).toContain(`/${ANTIGRAVITY_APP.version}-`);
    expect(ANTIGRAVITY_APP.sum).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('workflows', () => {
  const job = (file: string, name: string) => (parse(readFileSync(`.github/workflows/${file}`, 'utf8')) as {
    jobs: Record<string, { strategy: { matrix: { os?: string[]; tool: string[]; include?: { os: string; tool: string }[] } } }>;
  }).jobs[name]!.strategy.matrix;
  // The Antigravity app has an engine of its own, so it is compared on top of the program.
  const tools = [...specs.map((s) => s.id), 'antigravity-app'].sort();

  test('the daily drift run covers every tool', () => {
    expect([...job('tool-drift.yml', 'drift').tool].sort()).toEqual(tools);
  });
  test('pull requests run every suite, and OpenCode on Windows too', () => {
    const matrix = job('ci.yml', 'conformance');
    expect([...matrix.tool].sort()).toEqual(tools);
    expect(matrix.include).toContainEqual({ os: 'windows-latest', tool: 'opencode' });
  });
});
