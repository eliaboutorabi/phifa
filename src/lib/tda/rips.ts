/**
 * Vietoris–Rips persistent homology in dimensions 0 and 1, over Z/2.
 *
 * H0: Kruskal's algorithm with union–find on edges sorted by length; every
 * merge kills the younger component (all vertices are born at 0).
 * H1: column reduction of the boundary matrix of triangles (columns) over the
 * edges (rows), with the clearing optimisation: edges that kill an H0 class
 * cannot create an H1 class, and edges that are pivots of reduced columns are
 * paired. An unpaired, non-H0 edge gives an essential class (death = ∞ or the
 * threshold).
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
	/** number of edges and triangles used */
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
	const n = points.length;
	const D = distanceMatrix(points);

	// ---- edges, sorted by (length, i, j) ----
	const ei: number[] = [];
	const ej: number[] = [];
	const ew: number[] = [];
	for (let i = 0; i < n; i++)
		for (let j = i + 1; j < n; j++) {
			const w = D[i * n + j];
			if (w <= threshold) {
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

	const h1: Pair[] = [];
	let nTri = 0;
	if (maxDim >= 1 && n >= 3) {
		// ---- triangles: value = max edge rank; order by (diameter rank, then the other two) ----
		// A triangle's "key" is its maximal edge rank r_max; columns are processed by increasing key.
		// Ties among triangles with the same max edge are broken by the second-largest edge rank.
		const triMax: number[] = [];
		const triMid: number[] = [];
		const triMin: number[] = [];
		for (let i = 0; i < n; i++)
			for (let j = i + 1; j < n; j++) {
				const eij = edgeIndex[i * n + j];
				if (eij < 0) continue;
				for (let k = j + 1; k < n; k++) {
					const eik = edgeIndex[i * n + k];
					const ejk = edgeIndex[j * n + k];
					if (eik < 0 || ejk < 0) continue;
					let a = eij,
						b = eik,
						c = ejk;
					if (a < b) [a, b] = [b, a];
					if (b < c) [b, c] = [c, b];
					if (a < b) [a, b] = [b, a];
					triMax.push(a);
					triMid.push(b);
					triMin.push(c);
				}
			}
		nTri = triMax.length;
		const tOrder = Array.from({ length: nTri }, (_, k) => k).sort(
			(x, y) => triMax[x] - triMax[y] || triMid[x] - triMid[y] || triMin[x] - triMin[y]
		);
		// pivot (lowest = largest edge rank) -> reduced column
		const pivotOwner = new Map<number, Int32Array>();
		const paired = new Uint8Array(m);
		for (const t of tOrder) {
			// column as a sorted (descending) list of edge ranks
			let col: Int32Array = Int32Array.of(triMax[t], triMid[t], triMin[t]);
			// apparent-pair shortcut: if the max edge is unpaired and not negative, and no column owns it
			while (col.length > 0) {
				const low = col[0];
				const other = pivotOwner.get(low);
				if (!other) break;
				col = xorSortedDesc(col, other);
			}
			if (col.length === 0) continue;
			const low = col[0];
			pivotOwner.set(low, col);
			paired[low] = 1;
			const birth = E_w[low];
			const death = E_w[triMax[t]];
			if (death > birth) h1.push({ birth, death, edge: [E_i[low], E_j[low]] });
		}
		// essential H1 classes: positive edges never paired
		for (let r = 0; r < m; r++) {
			if (!negativeEdge[r] && !paired[r]) {
				h1.push({ birth: E_w[r], death: Infinity, edge: [E_i[r], E_j[r]] });
			}
		}
	}
	const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
	return { h0, h1, stats: { edges: m, triangles: nTri, ms: t1 - t0 } };
}

/** Symmetric difference of two strictly descending integer arrays. */
function xorSortedDesc(a: Int32Array, b: Int32Array): Int32Array {
	const out = new Int32Array(a.length + b.length);
	let i = 0,
		j = 0,
		k = 0;
	while (i < a.length && j < b.length) {
		if (a[i] === b[j]) {
			i++;
			j++;
		} else if (a[i] > b[j]) out[k++] = a[i++];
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
