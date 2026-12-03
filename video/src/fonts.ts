/**
 * The site's typefaces, from the same @fontsource-variable packages, loaded before any frame is
 * captured so that no frame is drawn in a fallback font.
 */
import '@fontsource-variable/cinzel';
import '@fontsource-variable/cormorant-garamond';
import '@fontsource-variable/cormorant-garamond/wght-italic.css';
import '@fontsource-variable/source-serif-4';
import '@fontsource-variable/source-serif-4/wght-italic.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import 'katex/dist/katex.min.css';
import { continueRender, delayRender } from 'remotion';

const faces = [
	'500 40px "Cinzel Variable"',
	'600 40px "Cormorant Garamond Variable"',
	'italic 500 40px "Cormorant Garamond Variable"',
	'400 40px "Source Serif 4 Variable"',
	'italic 400 40px "Source Serif 4 Variable"',
	'500 40px "Inter Variable"',
	'400 40px "JetBrains Mono Variable"',
	// KaTeX's faces, for the mathematics (src/components/TeX.tsx)
	'400 40px KaTeX_Main',
	'italic 400 40px KaTeX_Math',
	'400 40px KaTeX_Size1',
	'400 40px KaTeX_Size2'
];

if (typeof document !== 'undefined') {
	const handle = delayRender('Loading fonts');
	Promise.all(faces.map((f) => document.fonts.load(f, 'Topology ≈ λ₁ − 0.21')))
		.then(() => document.fonts.ready)
		.then(() => continueRender(handle))
		.catch((err) => {
			console.error(err);
			continueRender(handle);
		});
}
