// Small statistics helpers for the demos: logistic regression by Newton's method and
// label permutations within groups. Kept separate from the TDA engine.
import { cholesky, rng } from '#lib/tda/index.js';

/** Fitted probabilities of a logistic regression of y on X (with intercept), by Newton's method
 *  with a tiny ridge for stability. Features are standardised internally. */
export function logisticScores(X: number[][], y: number[], iters = 25): number[] {
	const n = X.length;
	const d = X[0].length;
	const mu = Array.from({ length: d }, (_, j) => X.reduce((s, r) => s + r[j], 0) / n);
	const sd = Array.from(
		{ length: d },
		(_, j) => Math.sqrt(X.reduce((s, r) => s + (r[j] - mu[j]) ** 2, 0) / n) || 1
	);
	const Z = X.map((r) => [1, ...r.map((v, j) => (v - mu[j]) / sd[j])]);
	const p1 = d + 1;
	let beta = new Array(p1).fill(0);
	const prob = (z: number[]) => 1 / (1 + Math.exp(-z.reduce((s, v, j) => s + v * beta[j], 0)));
	for (let it = 0; it < iters; it++) {
		const g = new Array(p1).fill(0);
		const H = Array.from({ length: p1 }, () => new Array(p1).fill(0));
		for (let i = 0; i < n; i++) {
			const p = prob(Z[i]);
			const w = p * (1 - p);
			for (let a = 0; a < p1; a++) {
				g[a] += (y[i] - p) * Z[i][a];
				for (let b = 0; b <= a; b++) H[a][b] += w * Z[i][a] * Z[i][b];
			}
		}
		for (let a = 0; a < p1; a++) {
			H[a][a] += 1e-6;
			for (let b = 0; b < a; b++) H[b][a] = H[a][b];
		}
		// solve H step = g via Cholesky
		const L = cholesky(H);
		const t = new Array(p1).fill(0);
		for (let a = 0; a < p1; a++) {
			let s = g[a];
			for (let b = 0; b < a; b++) s -= L[a][b] * t[b];
			t[a] = s / L[a][a];
		}
		const step = new Array(p1).fill(0);
		for (let a = p1 - 1; a >= 0; a--) {
			let s = t[a];
			for (let b = a + 1; b < p1; b++) s -= L[b][a] * step[b];
			step[a] = s / L[a][a];
		}
		beta = beta.map((b, j) => b + step[j]);
		if (Math.max(...step.map(Math.abs)) < 1e-8) break;
	}
	return Z.map(prob);
}

/** Indices grouped into `k` equal-count bins of `score`. */
export function scoreBins(score: number[], k: number): number[][] {
	const o = score.map((_, i) => i).sort((a, b) => score[a] - score[b]);
	const bins: number[][] = Array.from({ length: k }, () => []);
	o.forEach((i, r) => bins[Math.min(k - 1, Math.floor((r * k) / o.length))].push(i));
	return bins;
}

/** Labels permuted within each group (Fisher–Yates), with a seeded generator. */
export function shuffleWithin(y: number[], groups: number[][], seed: number): number[] {
	const u = rng(seed);
	const out = y.slice();
	for (const g of groups) {
		const v = g.map((i) => y[i]);
		for (let i = v.length - 1; i > 0; i--) {
			const j = Math.floor(u() * (i + 1));
			[v[i], v[j]] = [v[j], v[i]];
		}
		g.forEach((i, k) => (out[i] = v[k]));
	}
	return out;
}
