import { existsSync, readdirSync, readFileSync } from 'node:fs';

const FILE = /^(licen[cs]e|copying|notice)(-[\w.]+?)?(\.(md|txt))?$/i;
const RULE = '='.repeat(80);

/**
 * Licence texts of the libraries whose code is in the bundle. Their licences require the notices to travel with it.
 * @param {import('esbuild').Metafile} metafile
 */
export function thirdParty(metafile) {
  const names = new Set();
  for (const { inputs } of Object.values(metafile.outputs)) {
    for (const [path, { bytesInOutput }] of Object.entries(inputs)) {
      const name = /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(path)?.[1];
      if (name && bytesInOutput > 0) names.add(name);
    }
  }
  const parts = [...names].sort().map((name) => {
    const folder = `node_modules/${name}`;
    const files = existsSync(folder) ? readdirSync(folder).filter((file) => FILE.test(file)).sort() : [];
    if (files.length === 0) throw new Error(`${name} is in the bundle, but no licence file was found in ${folder}`);
    const { version, license } = JSON.parse(readFileSync(`${folder}/package.json`, 'utf8'));
    const texts = files.map((file) => readFileSync(`${folder}/${file}`, 'utf8').replaceAll('\r\n', '\n').trim());
    return `${RULE}\n${name} ${version} (${license})\n${RULE}\n\n${texts.join('\n\n')}\n`;
  });
  return `dist/honor.mjs contains code from the libraries below. Their licences follow.\n\n${parts.join('\n')}`;
}
