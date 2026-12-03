/** Small, deterministic animation helpers. All times are in seconds. */
import { Easing } from 'remotion';

/** The site's easings (--ease and --ease-out in layout.css). */
export const ease = Easing.bezier(0.22, 0.61, 0.36, 1);
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);

export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));

/** Eased progress 0 → 1 between times a and b. */
export function prog(t: number, a: number, b: number, e: (x: number) => number = ease): number {
	if (b <= a) return t >= b ? 1 : 0;
	return e(clamp((t - a) / (b - a)));
}

/** Rises over [a, a + d] and falls over [b, b + d2]: an element's visibility window. */
export function win(t: number, a: number, b: number, d = 0.5, d2 = d): number {
	return Math.min(prog(t, a, a + d, easeOut), 1 - prog(t, b, b + d2, ease));
}

export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

/** A seeded uniform generator (mulberry32), so every frame draws the same random layout. */
export function rng(seed: number) {
	let a = seed >>> 0 || 1;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Fade-up entrance: opacity, a small rise and a blur that clears. */
export function enter(t: number, a: number, d = 0.7, rise = 18, blur = 8) {
	const u = prog(t, a, a + d, easeOut);
	return {
		opacity: u,
		transform: `translateY(${(1 - u) * rise}px)`,
		filter: u < 1 ? `blur(${(1 - u) * blur}px)` : undefined
	} as const;
}
