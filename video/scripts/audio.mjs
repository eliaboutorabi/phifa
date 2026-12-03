/**
 * Render only a composition's sound (narration and music) as a WAV, to remix a clip without
 * rendering its frames again. Mux it over an earlier render, then level it with master.py:
 *
 *   node scripts/audio.mjs IntroDraft out/intro-audio.wav
 *   ffmpeg -i out/intro.mp4 -i out/intro-audio.wav -map 0:v -map 1:a -c:v copy -c:a pcm_s16le out/remix.mov
 *   python3 scripts/master.py mix out/remix.mov out/intro-mastered.mp4
 */
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [id, out] = process.argv.slice(2);
if (!id || !out) {
	console.error('usage: node scripts/audio.mjs <composition> <out.wav>');
	process.exit(1);
}
const shell =
	'/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const serveUrl = await bundle({ entryPoint: resolve(here, '../src/index.ts') });
const composition = await selectComposition({ serveUrl, id, browserExecutable: shell });
await renderMedia({
	composition,
	serveUrl,
	codec: 'wav',
	audioCodec: 'pcm-16',
	outputLocation: resolve(process.cwd(), out),
	browserExecutable: shell
});
console.log('wrote', out);
