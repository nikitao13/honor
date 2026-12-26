import { rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { options, terminalOptions } from './esbuild.mjs';
import { thirdParty } from './licences.mjs';

rmSync('dist', { recursive: true, force: true });
const [mainBuild, menuBuild] = await Promise.all([
  build({ ...options, metafile: true }),
  build({ ...terminalOptions, metafile: true }),
]);
const combinedMetafile = {
  inputs: { ...mainBuild.metafile.inputs, ...menuBuild.metafile.inputs },
  outputs: { ...mainBuild.metafile.outputs, ...menuBuild.metafile.outputs },
};
writeFileSync('dist/THIRD_PARTY_LICENSES.txt', thirdParty(combinedMetafile));
