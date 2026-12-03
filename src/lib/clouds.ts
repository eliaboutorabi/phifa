/** Small seeded point-cloud generators for the interactive figures. */
import { rng, gaussian } from '#lib/tda/index.js';

export type Cloud = number[][];

export function circle(n = 24, r = 1, noise = 0.06, seed = 3, cx = 0, cy = 0): Cloud {
	const u = rng(seed);
	return Array.from({ length: n }, (_, i) => {
		const a = (2 * Math.PI * i) / n + 0.15 * (u() - 0.5);
		return [cx + r * Math.cos(a) + noise * gaussian(u), cy + r * Math.sin(a) + noise * gaussian(u)];
	});
}

export function twoLoops(seed = 5): Cloud {
	return [...circle(18, 1, 0.05, seed, -1.25, 0), ...circle(12, 0.55, 0.04, seed + 1, 1.05, 0.1)];
}

export function figureEight(n = 34, seed = 7): Cloud {
	const u = rng(seed);
	return Array.from({ length: n }, (_, i) => {
		const t = (2 * Math.PI * i) / n;
		return [1.4 * Math.sin(t) + 0.05 * gaussian(u), 0.9 * Math.sin(t) * Math.cos(t) * 1.6 + 0.05 * gaussian(u)];
	});
}

export function blobs(seed = 11): Cloud {
	const u = rng(seed);
	const centres = [
		[-1, -0.6],
		[1, -0.4],
		[0.1, 0.9]
	];
	return centres.flatMap(([x, y]) => Array.from({ length: 10 }, () => [x + 0.22 * gaussian(u), y + 0.22 * gaussian(u)]));
}

export function noise(n = 30, seed = 13): Cloud {
	const u = rng(seed);
	return Array.from({ length: n }, () => [gaussian(u), gaussian(u)]);
}

export const presets: Record<string, () => Cloud> = {
	'Noisy circle': () => circle(),
	'Two loops': () => twoLoops(),
	'Figure eight': () => figureEight(),
	'Three clusters': () => blobs(),
	'Gaussian noise': () => noise()
};
