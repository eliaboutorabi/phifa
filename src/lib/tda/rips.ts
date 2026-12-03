/**
 * Vietoris–Rips persistent homology in dimensions 0 and 1, over Z/2.
 *
 * H0: Kruskal's algorithm with union–find on edges sorted by length; every
 * merge kills the younger component (all vertices are born at 0).
 * H1: reduction of the coboundary matrix (persistent cohomology, as in Ripser),
 * with clearing: minimum-spanning-forest edges, whose columns would reduce to
 * zero, are skipped. Without a threshold the filtration stops at the enclosing
 * radius, past which nothing changes. A column that reduces to zero is an
 * essential class (death = ∞); with a full distance matrix and no threshold
 * there are none. ripsDistances also takes a weighted graph (Infinity = no edge).
 *
 * The total order on simplices refines the filtration order, so the finite
 * (birth, death) values agree with any other correct implementation such as
 * Ripser. Pairs with zero persistence are dropped.
 */

export type Point = ArrayLike<number>;
export interface Pair {
	birth: number;
	death: number;
	/** vertices of the edge that creates the class (H1) or that merges it (H0) */
	edge?: [number, number];
}
export interface Diagram {
	h0: Pair[];
	h1: Pair[];
	/** edges in the filtration, triangle cofaces visited, run time */
	stats: { edges: number; triangles: number; ms: number };
}

export function distanceMatrix(points: Point[]): Float64Array {
	const n = points.length;
	const d = new Float64Array(n * n);
	for (let i = 0; i < n; i++) {
		const p = points[i];
		for (let j = i + 1; j < n; j++) {
			const q = points[j];
			let s = 0;
			for (let k = 0; k < p.length; k++) {
				const t = p[k] - q[k];
				s += t * t;
			}
			const v = Math.sqrt(s);
			d[i * n + j] = v;
			d[j * n + i] = v;
		}
	}
	return d;
}

/**
 * @param points     point cloud (any dimension)
 * @param threshold  maximum filtration value (Infinity = full complex)
 * @param maxDim     0 or 1
 */
export function rips(points: Point[], threshold = Infinity, maxDim: 0 | 1 = 1): Diagram {
	const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
	return ripsDistances(distanceMatrix(points), points.length, threshold, maxDim, t0);
}

/**
 * Rips (flag) persistence from an n × n matrix of filtration values, row-major. Entries equal to
 * Infinity mean "no edge", so a weighted graph gives the persistence of its flag complex filtered
 * by edge weight; loops of the graph that no triangle fills are essential H1 classes.
 */
export function ripsDistances(
	D: Float64Array,
	n: number,
	threshold = Infinity,
	maxDim: 0 | 1 = 1,
	t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
): Diagram {
	// Without a threshold, stop at the enclosing radius min_i max_j d(i, j): at that scale the
	// complex is a cone on the minimising point, so every cycle born up to then is filled and no
	// class is born or dies later (except the one essential component). Essential H1 classes can
	// therefore only appear below a user threshold or in a graph with missing edges.
	if (!Number.isFinite(threshold) && n > 1) {
		let enc = Infinity;
		for (let i = 0; i < n; i++) {
			let mx = 0;
			for (let j = 0; j < n; j++) mx = Math.max(mx, D[i * n + j]);
			enc = Math.min(enc, mx);
		}
		if (Number.isFinite(enc)) threshold = enc;
	}

	// ---- edges, sorted by (length, i, j) ----
	const ei: number[] = [];
	const ej: number[] = [];
	const ew: number[] = [];
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++) {
			const w = D[i * n + j];
			if (Number.isFinite(w) && w <= threshold) {
				ei.push(i);
				ej.push(j);
				ew.push(w);
			}
		}
	const m = ew.length;
	const order = Array.from({ length: m }, (_, k) => k).sort((a, b) => ew[a] - ew[b] || a - b);
	const E_i = new Int32Array(m);
	const E_j = new Int32Array(m);
	const E_w = new Float64Array(m);
	const edgeIndex = new Int32Array(n * n).fill(-1);
	order.forEach((k, r) => {
		E_i[r] = ei[k];
		E_j[r] = ej[k];
		E_w[r] = ew[k];
		edgeIndex[ei[k] * n + ej[k]] = r;
		edgeIndex[ej[k] * n + ei[k]] = r;
	});

	// ---- H0 ----
	const parent = new Int32Array(n);
	for (let i = 0; i < n; i++) parent[i] = i;
	const find = (x: number): number => {
		while (parent[x] !== x) {
			parent[x] = parent[parent[x]];
			x = parent[x];
		}
		return x;
	};
	const h0: Pair[] = [];
	const negativeEdge = new Uint8Array(m); // edge kills an H0 class
	for (let r = 0; r < m; r++) {
		const a = find(E_i[r]);
		const b = find(E_j[r]);
		if (a !== b) {
			parent[a] = b;
			negativeEdge[r] = 1;
			if (E_w[r] > 0) h0.push({ birth: 0, death: E_w[r], edge: [E_i[r], E_j[r]] });
		}
	}
	// essential H0 classes (one per connected component at the threshold)
	const roots = new Set<number>();
	for (let i = 0; i < n; i++) roots.add(find(i));
	for (let k = 0; k < roots.size; k++) h0.push({ birth: 0, death: Infinity });

	// ---- H1 by persistent cohomology (as in Ripser) ----
	// Columns are the coboundaries of edges, taken in decreasing filtration order; rows are
	// triangles, keyed by the ranks of their edges (max, mid, min), a total order that refines the
	// filtration. Clearing: the edges of the minimum spanning forest (those that kill an H0 class)
	// are pivots of the reduced 0-coboundary matrix, so their columns would reduce to zero and are
	// skipped. A column's pivot is its triangle of smallest key, i.e. the triangle that enters the
	// filtration first; it kills the class the edge creates. The pairs equal those of homology.
	const h1: Pair[] = [];
	let nTri = 0;
	if (maxDim >= 1 && n >= 3) {
		const m2 = m * m;
		const owner = new Map<number, Float64Array>();
		const buf = new Float64Array(n);
		for (let r = m - 1; r >= 0; r--) {
			if (negativeEdge[r]) continue;
			const i = E_i[r],
				j = E_j[r];
			let len = 0;
			for (let k = 0; k < n; k++) {
				if (k === i || k === j) continue;
				let a = edgeIndex[i * n + k];
				let b = edgeIndex[j * n + k];
				if (a < 0 || b < 0) continue;
				if (a < b) [a, b] = [b, a];
				// r may not be the largest edge of the triangle
				buf[len++] = r > a ? r * m2 + a * m + b : r > b ? a * m2 + r * m + b : a * m2 + b * m + r;
			}
			nTri += len;
			let col: Float64Array<ArrayBufferLike> = buf.slice(0, len).sort();
			while (col.length > 0) {
				const other = owner.get(col[0]);
				if (!other) break;
				col = xorSortedAsc(col, other);
			}
			if (col.length === 0) {
				h1.push({ birth: E_w[r], death: Infinity, edge: [i, j] });
				continue;
			}
			const piv = col[0];
			owner.set(piv, col);
			const death = E_w[Math.floor(piv / m2)];
			if (death > E_w[r]) h1.push({ birth: E_w[r], death, edge: [i, j] });
		}
		h1.sort((a, b) => a.birth - b.birth || a.death - b.death);
	}
	const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
	return { h0, h1, stats: { edges: m, triangles: nTri, ms: t1 - t0 } };
}

/** Symmetric difference of two strictly ascending arrays. */
function xorSortedAsc(a: Float64Array, b: Float64Array): Float64Array {
	const out = new Float64Array(a.length + b.length);
	let i = 0,
		j = 0,
		k = 0;
	while (i < a.length && j < b.length) {
		if (a[i] === b[j]) {
			i++;
			j++;
		} else if (a[i] < b[j]) out[k++] = a[i++];
		else out[k++] = b[j++];
	}
	while (i < a.length) out[k++] = a[i++];
	while (j < b.length) out[k++] = b[j++];
	return out.subarray(0, k);
}

/** Drop essential classes (death = ∞). */
export function finite(pairs: Pair[]): Pair[] {
	return pairs.filter((p) => Number.isFinite(p.death));
}
