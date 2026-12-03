/**
 * Render chosen moments of a composition as PNG stills, to check a clip without rendering it.
 *
 *   node scripts/stills.mjs Intro 1.6 5.5 13.5 [--scale 1] [--out out/stills]
 *
 * Times are in seconds. The bundle is built once for all stills.
 */
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => {
	const i = args.indexOf(k);
	if (i < 0) return d;
	const v = args[i + 1];
	args.splice(i, 2);
	return v;
};
const scale = Number(opt('--scale', '1'));
const outDir = resolve(here, '..', opt('--out', 'out/stills'));
const [id, ...times] = args;
mkdirSync(outDir, { recursive: true });

const shell =
	'/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({ entryPoint: resolve(here, '../src/index.ts') });
const composition = await selectComposition({ serveUrl, id, browserExecutable: shell });
for (const s of times) {
	const frame = Math.min(composition.durationInFrames - 1, Math.round(Number(s) * composition.fps));
	const output = resolve(outDir, `${id}-${String(s).replace('.', '_')}.png`);
	await renderStill({ composition, serveUrl, frame, output, scale, browserExecutable: shell });
	console.log('wrote', output);
}
