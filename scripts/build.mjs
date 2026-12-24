import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { options } from './esbuild.mjs';
import { thirdParty } from './licences.mjs';

const { metafile } = await build({ ...options, metafile: true });
writeFileSync('dist/THIRD_PARTY_LICENSES.txt', thirdParty(metafile));
