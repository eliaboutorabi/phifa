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
