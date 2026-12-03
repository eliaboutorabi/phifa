/**
 * Ball Mapper (Dłotko 2019): a greedy ε-net of the cloud; one node per ball
 * B(c, ε); an edge between two balls whenever they share a point.
 */
export interface BMNode {
	id: number;
	centre: number;
	members: number[];
}
export interface BMGraph {
	nodes: BMNode[];
	links: { source: number; target: number; w: number }[];
}

function dist2(a: ArrayLike<number>, b: ArrayLike<number>): number {
	let s = 0;
	for (let k = 0; k < a.length; k++) {
		const t = a[k] - b[k];
		s += t * t;
	}
	return s;
}

export function ballMapper(points: ArrayLike<number>[], eps: number, order?: number[]): BMGraph {
	const n = points.length;
	const e2 = eps * eps;
	const idx = order ?? Array.from({ length: n }, (_, i) => i);
	const covered = new Uint8Array(n);
	const centres: number[] = [];
	for (const i of idx) {
		if (covered[i]) continue;
		centres.push(i);
		const c = points[i];
		for (let j = 0; j < n; j++) if (!covered[j] && dist2(c, points[j]) <= e2) covered[j] = 1;
	}
	const members: number[][] = centres.map(() => []);
	const linkW = new Map<number, number>();
	const B = centres.length;
	const balls: number[] = [];
	for (let p = 0; p < n; p++) {
		balls.length = 0;
		for (let b = 0; b < B; b++) if (dist2(points[centres[b]], points[p]) <= e2) balls.push(b);
		for (const b of balls) members[b].push(p);
		for (let x = 0; x < balls.length; x++)
			for (let y = x + 1; y < balls.length; y++) {
				const key = balls[x] * B + balls[y];
				linkW.set(key, (linkW.get(key) ?? 0) + 1);
			}
	}
	return {
		nodes: centres.map((c, i) => ({ id: i, centre: c, members: members[i] })),
		links: [...linkW.entries()].map(([k, w]) => ({ source: Math.floor(k / B), target: k % B, w }))
	};
}

/** Moran's I of a node attribute over the (binary-weighted) graph. */
export function moransI(values: number[], links: { source: number; target: number }[]): number {
	const n = values.length;
	const mu = values.reduce((a, b) => a + b, 0) / n;
	const z = values.map((v) => v - mu);
	const den = z.reduce((a, b) => a + b * b, 0);
	if (!den || !links.length) return 0;
	let num = 0;
	for (const l of links) num += 2 * z[l.source] * z[l.target];
	return (n / (2 * links.length)) * (num / den);
}

/**
 * The same Ball Mapper graph as `ballMapper` (same centres, members and edge weights, in the same
 * order), found through a uniform grid on the first (up to) three coordinates, so that only
 * nearby candidates are checked. Several times faster on the study data; used where the graph
 * is recomputed while a slider moves.
 */
export function ballMapperGrid(
	points: ArrayLike<number>[],
	eps: number,
	order?: number[]
): BMGraph {
	const n = points.length;
	if (!n) return { nodes: [], links: [] };
	const d = points[0].length;
	const g = Math.min(3, d);
	const e2 = eps * eps;
	// flatten the coordinates
	const P = new Float64Array(n * d);
	for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) P[i * d + k] = points[i][k];
	const lo = new Float64Array(g).fill(Infinity);
	const hi = new Float64Array(g).fill(-Infinity);
	for (let i = 0; i < n; i++)
		for (let k = 0; k < g; k++) {
			const v = P[i * d + k];
			if (v < lo[k]) lo[k] = v;
			if (v > hi[k]) hi[k] = v;
		}
	// cells of side ε on the first g coordinates (at most 64 per axis)
	const side = new Float64Array(g);
	const dims = new Int32Array(g);
	for (let k = 0; k < g; k++) {
		const span = hi[k] - lo[k];
		dims[k] = Math.max(1, Math.min(64, Math.floor(span / eps) + 1));
		side[k] = Math.max(eps, span / dims[k] + 1e-12);
	}
	const cells = dims.reduce((a, b) => a * b, 1);
	const cellAt = (i: number) => {
		let c = 0;
		for (let k = 0; k < g; k++) {
			const q = Math.min(dims[k] - 1, Math.floor((P[i * d + k] - lo[k]) / side[k]));
			c = c * dims[k] + q;
		}
		return c;
	};
	// compressed buckets of a set of point indices
	const bucket = (ids: ArrayLike<number>) => {
		const cnt = new Int32Array(cells + 1);
		const cell = new Int32Array(ids.length);
		for (let t = 0; t < ids.length; t++) {
			cell[t] = cellAt(ids[t]);
			cnt[cell[t] + 1]++;
		}
		for (let c = 0; c < cells; c++) cnt[c + 1] += cnt[c];
		const fill = cnt.slice(0, cells);
		const out = new Int32Array(ids.length);
		for (let t = 0; t < ids.length; t++) out[fill[cell[t]]++] = t;
		return { start: cnt, items: out };
	};
	// visit the 3^g cells around point i (side ≥ ε, so every point within ε is in one of them)
	const near = (
		i: number,
		B: { start: Int32Array; items: Int32Array },
		visit: (t: number) => void
	) => {
		const q = new Int32Array(g);
		for (let k = 0; k < g; k++)
			q[k] = Math.min(dims[k] - 1, Math.floor((P[i * d + k] - lo[k]) / side[k]));
		const off = new Int32Array(g).fill(-1);
		for (;;) {
			let c = 0;
			let ok = true;
			for (let k = 0; k < g; k++) {
				const v = q[k] + off[k];
				if (v < 0 || v >= dims[k]) {
					ok = false;
					break;
				}
				c = c * dims[k] + v;
			}
			if (ok) for (let s = B.start[c]; s < B.start[c + 1]; s++) visit(B.items[s]);
			let k = g - 1;
			while (k >= 0 && off[k] === 1) off[k--] = -1;
			if (k < 0) break;
			off[k]++;
		}
	};
	const dist2i = (a: number, b: number) => {
		let s = 0;
		for (let k = 0; k < d; k++) {
			const t = P[a * d + k] - P[b * d + k];
			s += t * t;
		}
		return s;
	};

	// greedy ε-net, in the given order
	const all = new Int32Array(n).map((_, i) => i);
	const PB = bucket(all);
	const idx = order ?? Array.from({ length: n }, (_, i) => i);
	const covered = new Uint8Array(n);
	const centres: number[] = [];
	for (const i of idx) {
		if (covered[i]) continue;
		centres.push(i);
		near(i, PB, (j) => {
			if (!covered[j] && dist2i(i, j) <= e2) covered[j] = 1;
		});
	}

	// membership and edges, visiting balls in increasing order as `ballMapper` does
	const B = centres.length;
	const CB = bucket(centres);
	const members: number[][] = centres.map(() => []);
	const linkW = new Map<number, number>();
	const balls: number[] = [];
	for (let p = 0; p < n; p++) {
		balls.length = 0;
		near(p, CB, (b) => {
			if (dist2i(centres[b], p) <= e2) balls.push(b);
		});
		balls.sort((a, b) => a - b);
		for (const b of balls) members[b].push(p);
		for (let x = 0; x < balls.length; x++)
			for (let y = x + 1; y < balls.length; y++) {
				const key = balls[x] * B + balls[y];
				linkW.set(key, (linkW.get(key) ?? 0) + 1);
			}
	}
	return {
		nodes: centres.map((c, i) => ({ id: i, centre: c, members: members[i] })),
		links: [...linkW.entries()].map(([k, w]) => ({ source: Math.floor(k / B), target: k % B, w }))
	};
}
