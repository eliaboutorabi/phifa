/**
 * Day and night themes. The theme lives on <html data-theme>, set before first paint by the
 * inline script in app.html (stored choice, else the system preference). Components that draw
 * on a canvas, or need resolved colours for interpolation, read `theme.palette`, which is
 * refreshed from the CSS custom properties whenever the theme changes.
 */
export type Theme = 'night' | 'day';

const KEY = 'phifa-theme';
const TOKENS = [
	'bg-0',
	'bg-1',
	'bg-2',
	'bg-3',
	'ink',
	'ink-bright',
	'ink-dim',
	'ink-faint',
	'ink-ghost',
	'gold',
	'gold-bright',
	'line',
	'line-strong',
	'teal',
	'violet',
	'rose',
	'blue',
	'green',
	'amber',
	'red',
	'ramp-0',
	'ramp-1',
	'ramp-2',
	'ramp-3',
	'cloud-ball',
	'cloud-ball-edge',
	'cloud-simplex',
	'cloud-edge',
	'cloud-point',
	'cloud-glow',
	'graph-edge'
] as const;
export type Token = (typeof TOKENS)[number];

class ThemeState {
	current = $state<Theme>('night');
	palette = $state<Record<Token, string>>({} as Record<Token, string>);

	/** Read the theme that app.html put on <html>, and the resolved colours. */
	init() {
		const t = document.documentElement.dataset.theme;
		this.current = t === 'day' ? 'day' : 'night';
		this.refresh();
	}

	set(t: Theme) {
		document.documentElement.dataset.theme = t;
		try {
			localStorage.setItem(KEY, t);
		} catch {
			/* private mode: the choice lasts for this page only */
		}
		this.current = t;
		this.refresh();
	}

	toggle() {
		this.set(this.current === 'day' ? 'night' : 'day');
	}

	refresh() {
		const cs = getComputedStyle(document.documentElement);
		const p = {} as Record<Token, string>;
		for (const k of TOKENS) p[k] = cs.getPropertyValue(`--${k}`).trim();
		this.palette = p;
	}
}

export const theme = new ThemeState();

/** `#rrggbb` (or `#rgb`) with an alpha channel, as rgba(); other colour strings pass through. */
export function alpha(color: string, a: number): string {
	let h = color.trim();
	if (!h.startsWith('#')) return h;
	h = h.slice(1);
	if (h.length === 3) h = [...h].map((c) => c + c).join('');
	const n = parseInt(h.slice(0, 6), 16);
	return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
