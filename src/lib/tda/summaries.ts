import type { Pair } from './rips';

/** Lifetimes of the finite pairs. */
export function lifetimes(pairs: Pair[]): number[] {
	return pairs.filter((p) => Number.isFinite(p.death)).map((p) => p.death - p.birth);
}

/**
 * Exact L^p norm of the full persistence landscape (all layers).
 * Because, pointwise, the landscape layers are a re-ordering of the tent
 * functions, ‖λ‖_p^p = Σ_i ∫ tent_i^p = Σ_i 2 h_i^{p+1}/(p+1), h_i = (d_i − b_i)/2.
 */
export function landscapeNorm(pairs: Pair[], p = 1): number {
	let s = 0;
	for (const l of lifetimes(pairs)) {
		const h = l / 2;
		s += (2 * Math.pow(h, p + 1)) / (p + 1);
	}
	return Math.pow(s, 1 / p);
}

/** The first `k` landscape layers sampled on `grid` (for plotting). */
export function landscapeLayers(pairs: Pair[], grid: number[], k = 5): number[][] {
	const fin = pairs.filter((p) => Number.isFinite(p.death));
	const layers = Array.from({ length: k }, () => new Array(grid.length).fill(0));
	const tents = new Array(fin.length);
	grid.forEach((t, gi) => {
		for (let i = 0; i < fin.length; i++) {
			tents[i] = Math.max(0, Math.min(t - fin[i].birth, fin[i].death - t));
		}
		const sorted = tents.slice(0, fin.length).sort((a: number, b: number) => b - a);
		for (let j = 0; j < k && j < sorted.length; j++) layers[j][gi] = sorted[j];
	});
	return layers;
}

/** Numerical L^p norm on a grid (used to check the closed form). */
export function landscapeNormNumeric(pairs: Pair[], p = 1, n = 4000): number {
	const fin = pairs.filter((q) => Number.isFinite(q.death));
	if (!fin.length) return 0;
	const lo = Math.min(...fin.map((q) => q.birth));
	const hi = Math.max(...fin.map((q) => q.death));
	const dt = (hi - lo) / (n - 1);
	let total = 0;
	let prev = 0;
	for (let g = 0; g < n; g++) {
		const t = lo + g * dt;
		let s = 0;
		for (const q of fin) {
			const v = Math.max(0, Math.min(t - q.birth, q.death - t));
			s += Math.pow(v, p);
		}
		if (g > 0) total += ((s + prev) / 2) * dt;
		prev = s;
	}
	return Math.pow(total, 1 / p);
}

export function persistenceEntropy(pairs: Pair[]): number {
	const L = lifetimes(pairs).filter((x) => x > 0);
	const S = L.reduce((a, b) => a + b, 0);
	if (!S) return 0;
	return -L.reduce((a, l) => a + (l / S) * Math.log(l / S), 0);
}

export function totalPersistence(pairs: Pair[]): number {
	return lifetimes(pairs).reduce((a, b) => a + b, 0);
}

export function maxPersistence(pairs: Pair[]): number {
	return lifetimes(pairs).reduce((a, b) => Math.max(a, b), 0);
}
