/** Small dense linear algebra for low-dimensional point clouds (d ≲ 20). */

export type Vec = number[];
export type Mat = number[][];

export function mean(X: Vec[]): Vec {
	const d = X[0].length;
	const m = new Array(d).fill(0);
	for (const x of X) for (let k = 0; k < d; k++) m[k] += x[k];
	return m.map((v) => v / X.length);
}

export function covariance(X: Vec[]): Mat {
	const d = X[0].length;
	const mu = mean(X);
	const C: Mat = Array.from({ length: d }, () => new Array(d).fill(0));
	for (const x of X)
		for (let i = 0; i < d; i++)
			for (let j = i; j < d; j++) C[i][j] += (x[i] - mu[i]) * (x[j] - mu[j]);
	for (let i = 0; i < d; i++)
		for (let j = i; j < d; j++) {
			C[i][j] /= X.length - 1;
			C[j][i] = C[i][j];
		}
	return C;
}

/** Symmetric eigen-decomposition by cyclic Jacobi rotations. Eigenvalues sorted descending. */
export function eigSym(A: Mat): { values: Vec; vectors: Mat } {
	const n = A.length;
	const a = A.map((r) => r.slice());
	const V: Mat = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
	for (let sweep = 0; sweep < 100; sweep++) {
		let off = 0;
		for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
		if (off < 1e-22) break;
		for (let p = 0; p < n; p++)
			for (let q = p + 1; q < n; q++) {
				if (Math.abs(a[p][q]) < 1e-300) continue;
				const theta = (a[q][q] - a[p][p]) / (2 * a[p][q]);
				const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
				const c = 1 / Math.sqrt(t * t + 1);
				const s = t * c;
				for (let k = 0; k < n; k++) {
					const akp = a[k][p];
					const akq = a[k][q];
					a[k][p] = c * akp - s * akq;
					a[k][q] = s * akp + c * akq;
				}
				for (let k = 0; k < n; k++) {
					const apk = a[p][k];
					const aqk = a[q][k];
					a[p][k] = c * apk - s * aqk;
					a[q][k] = s * apk + c * aqk;
				}
				for (let k = 0; k < n; k++) {
					const vkp = V[k][p];
					const vkq = V[k][q];
					V[k][p] = c * vkp - s * vkq;
					V[k][q] = s * vkp + c * vkq;
				}
			}
	}
	const idx = Array.from({ length: n }, (_, i) => i).sort((i, j) => a[j][j] - a[i][i]);
	return {
		values: idx.map((i) => a[i][i]),
		vectors: idx.map((i) => V.map((row) => row[i]))
	};
}

/** Project onto the top-k principal axes. */
export function pca(X: Vec[], k = 2): { Y: Vec[]; axes: Mat; values: Vec; mu: Vec } {
	const mu = mean(X);
	const { values, vectors } = eigSym(covariance(X));
	const axes = vectors.slice(0, k);
	const Y = X.map((x) => axes.map((ax) => ax.reduce((s, a, i) => s + a * (x[i] - mu[i]), 0)));
	return { Y, axes, values, mu };
}

export function cholesky(A: Mat): Mat {
	const n = A.length;
	const L: Mat = Array.from({ length: n }, () => new Array(n).fill(0));
	for (let i = 0; i < n; i++)
		for (let j = 0; j <= i; j++) {
			let s = A[i][j];
			for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
			L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-18)) : s / L[j][j];
		}
	return L;
}

/** Mulberry32: tiny seeded PRNG. */
export function rng(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function gaussian(r: () => number): number {
	let u = 0;
	while (u === 0) u = r();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

/** n draws from N(mu, C). */
export function sampleGaussian(mu: Vec, C: Mat, n: number, seed = 1): Vec[] {
	const L = cholesky(C);
	const r = rng(seed);
	const d = mu.length;
	return Array.from({ length: n }, () => {
		const z = Array.from({ length: d }, () => gaussian(r));
		return mu.map((m, i) => m + L[i].reduce((s, l, k) => s + l * z[k], 0));
	});
}

/** Shuffle each coordinate independently (destroys cross-dependence, keeps marginals). */
export function permuteColumns(X: Vec[], seed = 1): Vec[] {
	const r = rng(seed);
	const d = X[0].length;
	const cols = Array.from({ length: d }, (_, k) => X.map((x) => x[k]));
	for (const c of cols)
		for (let i = c.length - 1; i > 0; i--) {
			const j = Math.floor(r() * (i + 1));
			[c[i], c[j]] = [c[j], c[i]];
		}
	return X.map((_, i) => cols.map((c) => c[i]));
}

/** Centre and divide by sqrt(trace of covariance). */
export function normaliseScale(X: Vec[]): Vec[] {
	const mu = mean(X);
	const C = covariance(X);
	const s = Math.sqrt(C.reduce((a, row, i) => a + row[i], 0));
	return X.map((x) => x.map((v, i) => (v - mu[i]) / s));
}

/** Mahalanobis whitening. */
export function whiten(X: Vec[]): Vec[] {
	const mu = mean(X);
	const { values, vectors } = eigSym(covariance(X));
	return X.map((x) => {
		const c = x.map((v, i) => v - mu[i]);
		const proj = vectors.map((v, k) => v.reduce((s, a, i) => s + a * c[i], 0) / Math.sqrt(Math.max(values[k], 1e-18)));
		// rotate back so the cloud keeps its orientation
		return c.map((_, i) => vectors.reduce((s, v, k) => s + v[i] * proj[k], 0));
	});
}
