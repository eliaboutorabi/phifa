/**
 * Small simulation and statistics helpers for the tutorial demos: heavy-tailed clouds and their
 * twins, Betti curves, simplex counts, the bottleneck distance of small diagrams, ROC and PR
 * curves, Kendall's τ and nearest-neighbour shares. Everything here is cheap enough to run on
 * every slider move for the sizes the tutorial uses.
 */
import {
	rng,
	gaussian,
	mean,
	covariance,
	cholesky,
	sampleGaussian,
	permuteColumns,
	type Pair
} from '#lib/tda/index.js';

type Vec = number[];
type Mat = number[][];

// ---------------------------------------------------------------- clouds and twins

/** m × m equicorrelation matrix with unit variances. */
export function equicorr(m: number, rho: number): Mat {
	return Array.from({ length: m }, (_, i) =>
		Array.from({ length: m }, (_, j) => (i === j ? 1 : rho))
	);
}

/**
 * n draws from a multivariate Student-t law with ν degrees of freedom, scaled so that the
 * covariance is C (needs ν > 2). ν = Infinity gives the Gaussian.
 */
export function studentCloud(n: number, C: Mat, nu: number, seed: number): Vec[] {
	const L = cholesky(C);
	const u = rng(seed);
	const m = C.length;
	return Array.from({ length: n }, () => {
		const z = Array.from({ length: m }, () => gaussian(u));
		let s = 1;
		if (Number.isFinite(nu)) {
			let w = 0;
			for (let k = 0; k < nu; k++) w += gaussian(u) ** 2;
			s = Math.sqrt((nu - 2) / w);
		}
		return L.map((row) => s * row.reduce((a, l, k) => a + l * z[k], 0));
	});
}

/** Gaussian twin: n draws from N(mean(X), cov(X)). */
export function gaussianTwin(X: Vec[], seed: number): Vec[] {
	return sampleGaussian(mean(X), covariance(X), X.length, seed);
}

/** Permutation twin: each coordinate shuffled on its own (keeps marginals, destroys dependence). */
export function permutationTwin(X: Vec[], seed: number): Vec[] {
	return permuteColumns(X, seed);
}

/**
 * Elliptical twin: every whitened point y = L⁻¹(x − μ̂) keeps its length and gets a uniformly
 * random direction, x* = μ̂ + ‖y‖ L u. Keeps the covariance and the radial law (the tails).
 */
export function ellipticalTwin(X: Vec[], seed: number): Vec[] {
	const mu = mean(X);
	const L = cholesky(covariance(X));
	const m = mu.length;
	const u = rng(seed);
	return X.map((x) => {
		// forward substitution: L y = x − μ
		const y = new Array(m).fill(0);
		for (let i = 0; i < m; i++) {
			let s = x[i] - mu[i];
			for (let k = 0; k < i; k++) s -= L[i][k] * y[k];
			y[i] = s / L[i][i];
		}
		const r = Math.hypot(...y);
		const g = Array.from({ length: m }, () => gaussian(u));
		const gn = Math.hypot(...g) || 1;
		return mu.map((mi, i) => mi + (r / gn) * L[i].reduce((a, l, k) => a + l * g[k], 0));
	});
}

/** Number of null values strictly below the observed one (the rank test's statistic). */
export function rankBelow(obs: number, nulls: number[]): number {
	return nulls.reduce((a, v) => a + (v < obs ? 1 : 0), 0);
}

/** Trace of the sample covariance. */
export function covTrace(X: Vec[]): number {
	const C = covariance(X);
	return C.reduce((a, row, i) => a + row[i], 0);
}

/** Within-sample percentile ranks in (0, 1), ties averaged. */
export function percentileRanks(v: number[]): number[] {
	const n = v.length;
	const o = v.map((_, i) => i).sort((a, b) => v[a] - v[b]);
	const r = new Array(n);
	for (let i = 0; i < n;) {
		let j = i;
		while (j + 1 < n && v[o[j + 1]] === v[o[i]]) j++;
		const rank = (i + j) / 2 + 0.5;
		for (let k = i; k <= j; k++) r[o[k]] = rank / n;
		i = j + 1;
	}
	return r;
}

// ---------------------------------------------------------------- complexes and homology

/** Betti number of a diagram at scale ε: classes born at or before ε that are still alive. */
export function betti(pairs: Pair[], eps: number, plusOne = false): number {
	let k = plusOne ? 1 : 0;
	for (const p of pairs)
		if (p.birth <= eps && p.death > eps && (plusOne ? Number.isFinite(p.death) : true)) k++;
	return k;
}

/** Vertices, edges, triangles and connected components of the Rips complex of a 2-D cloud. */
export function complexCounts(points: Vec[], eps: number) {
	const n = points.length;
	const adj: Uint8Array[] = Array.from({ length: n }, () => new Uint8Array(n));
	const parent = Array.from({ length: n }, (_, i) => i);
	const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
	let E = 0;
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++) {
			const d = Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]);
			if (d <= eps) {
				adj[i][j] = adj[j][i] = 1;
				E++;
				parent[find(i)] = find(j);
			}
		}
	let T = 0;
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++) {
			if (!adj[i][j]) continue;
			for (let k = j + 1; k < n; k++) if (adj[i][k] && adj[j][k]) T++;
		}
	let c = 0;
	for (let i = 0; i < n; i++) if (find(i) === i) c++;
	return { V: n, E, T, components: c, cycleRank: E - n + c };
}

/** Bottleneck distance between two finite diagrams (small sizes: binary search + matching). */
export function bottleneck(A: Pair[], B: Pair[]): number {
	const a = A.filter((p) => Number.isFinite(p.death));
	const b = B.filter((p) => Number.isFinite(p.death));
	const n = a.length;
	const m = b.length;
	const N = n + m;
	if (!N) return 0;
	// left: a_0..a_{n-1}, diagonal copies of b; right: b_0..b_{m-1}, diagonal copies of a
	const cost = (i: number, j: number): number => {
		const li = i < n;
		const rj = j < m;
		if (li && rj)
			return Math.max(Math.abs(a[i].birth - b[j].birth), Math.abs(a[i].death - b[j].death));
		if (li && !rj) return j - m === i ? (a[i].death - a[i].birth) / 2 : Infinity;
		if (!li && rj) return i - n === j ? (b[j].death - b[j].birth) / 2 : Infinity;
		return 0;
	};
	const C: number[][] = Array.from({ length: N }, (_, i) =>
		Array.from({ length: N }, (_, j) => cost(i, j))
	);
	const cand = [...new Set(C.flat().filter(Number.isFinite))].sort((x, y) => x - y);
	const perfect = (t: number): boolean => {
		const matchR = new Int32Array(N).fill(-1);
		const tryK = (i: number, seen: Uint8Array): boolean => {
			for (let j = 0; j < N; j++) {
				if (C[i][j] > t || seen[j]) continue;
				seen[j] = 1;
				if (matchR[j] < 0 || tryK(matchR[j], seen)) {
					matchR[j] = i;
					return true;
				}
			}
			return false;
		};
		for (let i = 0; i < N; i++) if (!tryK(i, new Uint8Array(N))) return false;
		return true;
	};
	let lo = 0;
	let hi = cand.length - 1;
	while (lo < hi) {
		const mid = (lo + hi) >> 1;
		if (perfect(cand[mid])) hi = mid;
		else lo = mid + 1;
	}
	return cand[lo];
}

// ---------------------------------------------------------------- evaluation

/** ROC curve points (FPR, TPR), from the highest score down. */
export function rocCurve(score: number[], y: number[]): [number, number][] {
	const o = score.map((_, i) => i).sort((i, j) => score[j] - score[i]);
	const P = y.reduce((a, v) => a + v, 0);
	const Nn = y.length - P;
	let tp = 0;
	let fp = 0;
	const out: [number, number][] = [[0, 0]];
	for (const i of o) {
		if (y[i]) tp++;
		else fp++;
		out.push([fp / Nn, tp / P]);
	}
	return out;
}

/** Area under the ROC curve (Mann–Whitney form, ties counted half). */
export function auc(score: number[], y: number[]): number {
	const o = score.map((_, i) => i).sort((i, j) => score[i] - score[j]);
	let rankSum = 0;
	let P = 0;
	for (let r = 0; r < o.length;) {
		let s = r;
		while (s + 1 < o.length && score[o[s + 1]] === score[o[r]]) s++;
		const avg = (r + s) / 2 + 1;
		for (let k = r; k <= s; k++)
			if (y[o[k]]) {
				rankSum += avg;
				P++;
			}
		r = s + 1;
	}
	const Nn = o.length - P;
	return (rankSum - (P * (P + 1)) / 2) / (P * Nn);
}

/** Precision–recall curve points (recall, precision), and average precision. */
export function prCurve(score: number[], y: number[]): { curve: [number, number][]; ap: number } {
	const o = score.map((_, i) => i).sort((i, j) => score[j] - score[i]);
	const P = y.reduce((a, v) => a + v, 0);
	let tp = 0;
	let ap = 0;
	const curve: [number, number][] = [];
	o.forEach((i, k) => {
		if (y[i]) {
			tp++;
			ap += tp / (k + 1);
		}
		curve.push([tp / P, tp / (k + 1)]);
	});
	return { curve, ap: ap / P };
}

/** Kendall's τ between a series and time (τ-a; the series are continuous, so ties are rare). */
export function kendallTime(x: ArrayLike<number>, from = 0, to = x.length): number {
	let s = 0;
	const n = to - from;
	for (let i = from; i < to; i++) for (let j = i + 1; j < to; j++) s += Math.sign(x[j] - x[i]);
	return s / ((n * (n - 1)) / 2);
}

/**
 * Kendall's τ against time for every window of length `L` ending at L, L + step, … ≤ x.length,
 * the same values as kendallTime, but updated as the window slides (O(L) per day, not O(L²)).
 */
export function kendallTimeRolling(x: ArrayLike<number>, L: number, step = 1): number[] {
	const out: number[] = [];
	const T = x.length;
	if (L < 2 || T < L) return out;
	const pairs = (L * (L - 1)) / 2;
	let s = 0;
	for (let i = 0; i < L; i++) for (let j = i + 1; j < L; j++) s += Math.sign(x[j] - x[i]);
	// window [a, a + L) ends at a + L
	for (let a = 0; ; a++) {
		const end = a + L;
		if ((end - L) % step === 0) out.push(s / pairs);
		if (end >= T) break;
		// drop x[a], then add x[end]
		for (let j = a + 1; j < end; j++) s -= Math.sign(x[j] - x[a]);
		for (let i = a + 1; i < end; i++) s += Math.sign(x[end] - x[i]);
	}
	return out;
}

// ---------------------------------------------------------------- maps

/** Indices of the k nearest neighbours of every point (brute force, Euclidean). */
export function knn(X: Vec[], k: number): number[][] {
	const n = X.length;
	return X.map((p, i) => {
		const d: [number, number][] = [];
		for (let j = 0; j < n; j++)
			if (j !== i) d.push([Math.hypot(...p.map((v, t) => v - X[j][t])), j]);
		d.sort((a, b) => a[0] - b[0]);
		return d.slice(0, k).map((e) => e[1]);
	});
}

/** Share of cases among the k nearest neighbours of cases. */
export function caseShare(nbrs: number[][], y: number[]): number {
	let num = 0;
	let den = 0;
	nbrs.forEach((nb, i) => {
		if (!y[i]) return;
		for (const j of nb) num += y[j];
		den += nb.length;
	});
	return den ? num / den : 0;
}

/** Outcome rate in each ball of a Ball Mapper graph. */
export function ballRates(members: number[][], y: number[]): number[] {
	return members.map((ms) => ms.reduce((a, i) => a + y[i], 0) / Math.max(1, ms.length));
}

/** Seeded Bernoulli draws. */
export function bernoulli(p: number[], seed: number): number[] {
	const u = rng(seed);
	return p.map((q) => (u() < q ? 1 : 0));
}

/** Seeded shuffle of all labels. */
export function shuffle(y: number[], seed: number): number[] {
	const u = rng(seed);
	const v = y.slice();
	for (let i = v.length - 1; i > 0; i--) {
		const j = Math.floor(u() * (i + 1));
		[v[i], v[j]] = [v[j], v[i]];
	}
	return v;
}

/** One-sided permutation p-value with the +1 correction: (1 + #{null ≥ obs}) / (1 + B). */
export function pUpper(obs: number, nulls: number[]): number {
	return (1 + nulls.reduce((a, v) => a + (v >= obs ? 1 : 0), 0)) / (1 + nulls.length);
}

export const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
