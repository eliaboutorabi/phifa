/**
 * The site's night theme (src/routes/layout.css), so the video and the site share one look.
 * Keep these in step with the tokens there.
 */
export const C = {
	bg0: '#04060c',
	bg1: '#070b15',
	bg2: '#0c1222',
	bg3: '#121a2f',
	bg4: '#1a2440',
	ink: '#ebe5d5',
	inkBright: '#fbf6e8',
	inkDim: '#bdb6a4',
	inkFaint: '#8b8676',
	inkGhost: '#5d5a50',
	gold: '#d8b26e',
	goldBright: '#f4d79c',
	goldPale: '#f9e9c4',
	goldDeep: '#a5803f',
	goldGlow: 'rgba(242, 205, 135, 0.35)',
	line: 'rgba(216, 178, 110, 0.26)',
	lineStrong: 'rgba(216, 178, 110, 0.5)',
	lineFaint: 'rgba(216, 178, 110, 0.12)',
	teal: '#5fd6cf',
	violet: '#a493ff',
	rose: '#f28db6',
	blue: '#74a9ff',
	green: '#84d9a2',
	amber: '#f4b55f',
	goldSoft: 'rgba(216, 178, 110, 0.12)',
	roseSoft: 'rgba(242, 141, 182, 0.14)',
	tealSoft: 'rgba(95, 214, 207, 0.14)',
	ramp: ['#24304f', '#5fd6cf', '#f4d79c', '#f28db6'],
	cloudBall: 'rgba(216, 178, 110, 0.07)',
	cloudBallEdge: 'rgba(216, 178, 110, 0.22)',
	cloudSimplex: 'rgba(95, 214, 207, 0.1)',
	cloudEdge: 'rgba(95, 214, 207, 0.55)',
	cloudPoint: '#f4d79c',
	graphEdge: 'rgba(216, 178, 110, 0.2)',
	panel: 'linear-gradient(180deg, rgba(18, 26, 47, 0.78), rgba(9, 14, 27, 0.86))',
	iridescent: 'linear-gradient(115deg, #6fd6e8 0%, #8f7cf7 38%, #ee8fbf 70%, #f6d29a 100%)'
} as const;

export const F = {
	display: "'Cinzel Variable', 'Cinzel', Georgia, serif",
	elegant: "'Cormorant Garamond Variable', 'Cormorant Garamond', Garamond, Georgia, serif",
	body: "'Source Serif 4 Variable', 'Source Serif 4', Georgia, serif",
	ui: "'Inter Variable', Inter, system-ui, sans-serif",
	mono: "'JetBrains Mono Variable', 'JetBrains Mono', ui-monospace, monospace"
} as const;

/** Interpolate the outcome-rate ramp (--ramp-0 … --ramp-3) at u in [0, 1]. */
export function ramp(u: number): string {
	const stops = C.ramp.map(hex);
	const x = Math.max(0, Math.min(1, u)) * (stops.length - 1);
	const i = Math.min(stops.length - 2, Math.floor(x));
	const f = x - i;
	const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
	return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

function hex(h: string): [number, number, number] {
	const n = parseInt(h.slice(1), 16);
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
