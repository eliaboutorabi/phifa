/**
 * Render the phifa logo as PNGs, for use as a reference image (thumbnail.py) and in layouts:
 *
 *   node scripts/logo.mjs out/thumbs
 *
 * Writes logo-mark.png (the mark alone, 1024 px), logo-mark-clear.png (its contents on transparency) and logo-lockup.png (the mark with the PHIFA
 * wordmark in Cinzel and its expansion), both on the night navy.
 */
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.cwd(), process.argv[2] ?? 'out/thumbs');
const svg = readFileSync(resolve(here, '../public/images/phifa-mark.svg'), 'utf8');
const font = (pkg, file) => resolve(here, `../node_modules/@fontsource-variable/${pkg}/files/${file}`);
const css = `
@font-face { font-family: Cinzel; src: url(file://${font('cinzel', 'cinzel-latin-wght-normal.woff2')}); font-weight: 400 900; }
@font-face { font-family: Inter; src: url(file://${font('inter', 'inter-latin-wght-normal.woff2')}); font-weight: 100 900; }
html, body { margin: 0; background: #070b15; }
`;
const shell = '/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell';
const browser = await chromium.launch({ executablePath: shell });
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });

await page.setContent(`<style>${css} svg{width:1024px;height:1024px;display:block}</style>${svg}`);
await page.screenshot({ path: `${out}/logo-mark.png`, omitBackground: true });

// the mark's contents alone, on transparency, to lay over a picture (thumbnail.py --relogo)
const clear = svg.replace(/<rect[^>]*\/>/, '');
await page.setContent(`<style>html,body{margin:0;background:transparent} svg{width:1024px;height:1024px;display:block}</style>${clear}`);
await page.screenshot({ path: `${out}/logo-mark-clear.png`, omitBackground: true });

await page.setViewportSize({ width: 2000, height: 600 });
await page.setContent(`<style>${css}
.l{display:flex;align-items:center;gap:56px;height:600px;padding:0 90px}
.l svg{width:360px;height:360px;flex:none}
.n{font-family:Cinzel;font-weight:600;font-size:188px;letter-spacing:.06em;color:#f2cd87;line-height:1}
.s{font-family:Inter;font-size:38px;letter-spacing:.08em;color:#ebe5d5;opacity:.85;margin-top:22px}
</style><div class="l">${svg}<div><div class="n">PHIFA</div><div class="s">Persistent Homology in Finance and Accounting</div></div></div>`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: `${out}/logo-lockup.png` });
await browser.close();
console.log(`wrote ${out}/logo-mark.png, logo-mark-clear.png and logo-lockup.png`);
