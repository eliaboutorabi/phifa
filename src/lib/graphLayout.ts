/**
 * A fast, deterministic force layout for Ball Mapper graphs (up to a few thousand nodes).
 *
 * The forces are those of the d3-force layout the site used before (springs along edges whose
 * rest length is the sum of the two radii plus a gap, repulsion between nearby nodes, collision,
 * and a weak pull to the centre), but the repulsion is short-range and found through a uniform
 * grid, so a tick costs O(nodes + edges) instead of a Barnes–Hut traversal. Nodes may start from
 * given coordinates (for Ball Mapper, the first two principal components of the ball centres),
 * which places the graph roughly as the data lie and lets the layout settle in a few hundred
 * ticks. The output is fitted to the box `width` × `height`.
 */

export interface LayoutInput {
	/** node radii, in px of the layout box */
	r: ArrayLike<number>;
	/** edges as index pairs into the node list */
	links: ArrayLike<readonly [number, number]>;
	width: number;
	height: number;
	/** optional starting coordinates (any units), one [x, y] per node */
	init?: ArrayLike<readonly [number, number]> | null;
	seed?: number;
	ticks?: number;
}

// the four 'forward' neighbours of a grid cell
const NX = [1, -1, 0, 1];
const NY = [0, 1, 1, 1];

export interface LayoutOutput {
	x: Float64Array;
	y: Float64Array;
	r: Float64Array;
}

export function layoutGraph(inp: LayoutInput): LayoutOutput {
	const n = inp.r.length;
	const { width: W, height: H } = inp;
	const x = new Float64Array(n);
	const y = new Float64Array(n);
	const vx = new Float64Array(n);
	const vy = new Float64Array(n);
	const r = Float64Array.from(inp.r);
	if (n === 0) return { x, y, r };

	let s = (inp.seed ?? 1) % 2147483647 || 1;
	const rand = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;

	// the area the nodes need, to scale the starting positions
	let area = 0;
	for (let i = 0; i < n; i++) area += Math.PI * (r[i] + 2) ** 2;
	const R0 = Math.sqrt((area * 2.2) / Math.PI);
	const cx = W / 2;
	const cy = H / 2;

	if (inp.init && inp.init.length === n) {
		let mx = 0;
		let my = 0;
		for (let i = 0; i < n; i++) {
			mx += inp.init[i][0] / n;
			my += inp.init[i][1] / n;
		}
		let ss = 0;
		for (let i = 0; i < n; i++) ss += (inp.init[i][0] - mx) ** 2 + (inp.init[i][1] - my) ** 2;
		const rms = Math.sqrt(ss / n) || 1;
		const k = (0.62 * R0) / rms;
		for (let i = 0; i < n; i++) {
			x[i] = cx + (inp.init[i][0] - mx) * k + rand() * 2;
			y[i] = cy + (inp.init[i][1] - my) * k + rand() * 2;
		}
	} else {
		const step = R0 / Math.sqrt(n + 1);
		for (let i = 0; i < n; i++) {
			const a = i * 2.399963;
			const rr = step * Math.sqrt(i + 0.5);
			x[i] = cx + rr * Math.cos(a) + rand() * 2;
			y[i] = cy + rr * Math.sin(a) + rand() * 2;
		}
	}

	// edges, with d3's degree bias so that hubs move less than leaves
	const L = inp.links.length;
	const ls = new Int32Array(L);
	const lt = new Int32Array(L);
	const deg = new Float64Array(n);
	for (let e = 0; e < L; e++) {
		ls[e] = inp.links[e][0];
		lt[e] = inp.links[e][1];
		deg[ls[e]]++;
		deg[lt[e]]++;
	}
	const bias = new Float64Array(L);
	const rest = new Float64Array(L);
	for (let e = 0; e < L; e++) {
		bias[e] = deg[ls[e]] / (deg[ls[e]] + deg[lt[e]]);
		rest[e] = r[ls[e]] + r[lt[e]] + 6;
	}

	// a uniform grid for the short-range forces
	// The cell size is the range of the repulsion, a few typical radii. Two nodes closer than that
	// repel (and collide if they overlap); the few nodes so large that they could overlap a node
	// beyond that range get an extra, collision-only search.
	let rmax = 0;
	let rmean = 0;
	for (let i = 0; i < n; i++) {
		rmax = Math.max(rmax, r[i]);
		rmean += r[i] / n;
	}
	const cut = Math.min(2 * rmax + 3, Math.max(14, 3.2 * rmean + 8));
	const cut2 = cut * cut;
	const big: number[] = [];
	for (let i = 0; i < n; i++) if (r[i] + rmax + 2.4 > cut) big.push(i);
	const isBig = new Uint8Array(n);
	for (const i of big) isBig[i] = 1;
	const reach = Math.ceil((2 * rmax + 2.4) / cut);
	const cellOf = new Int32Array(n);
	const order = new Int32Array(n);
	let start = new Int32Array(1);
	let count = new Int32Array(1);

	const ticks = inp.ticks ?? (n > 3000 ? 130 : n > 1200 ? 180 : 300);
	const decay = 1 - Math.pow(0.001, 1 / ticks);
	let alpha = 1;
	const strength = 0.6;
	const charge = 18;
	for (let t = 0; t < ticks; t++) {
		alpha += (0 - alpha) * decay;

		// springs (as d3.forceLink, positions anticipated by one step)
		for (let e = 0; e < L; e++) {
			const a = ls[e];
			const b = lt[e];
			let dx = x[b] + vx[b] - x[a] - vx[a] || rand() * 1e-6;
			let dy = y[b] + vy[b] - y[a] - vy[a] || rand() * 1e-6;
			let l = Math.sqrt(dx * dx + dy * dy);
			l = ((l - rest[e]) / l) * alpha * strength;
			dx *= l;
			dy *= l;
			vx[b] -= dx * bias[e];
			vy[b] -= dy * bias[e];
			vx[a] += dx * (1 - bias[e]);
			vy[a] += dy * (1 - bias[e]);
		}

		// grid: bucket the nodes by cell (counting sort)
		let x0 = Infinity;
		let y0 = Infinity;
		let x1 = -Infinity;
		let y1 = -Infinity;
		for (let i = 0; i < n; i++) {
			if (x[i] < x0) x0 = x[i];
			if (x[i] > x1) x1 = x[i];
			if (y[i] < y0) y0 = y[i];
			if (y[i] > y1) y1 = y[i];
		}
		const gw = Math.max(1, Math.min(512, Math.floor((x1 - x0) / cut) + 1));
		const gh = Math.max(1, Math.min(512, Math.floor((y1 - y0) / cut) + 1));
		const cells = gw * gh;
		if (count.length < cells) {
			count = new Int32Array(cells);
			start = new Int32Array(cells + 1);
		} else count.fill(0, 0, cells);
		for (let i = 0; i < n; i++) {
			const gx = Math.min(gw - 1, Math.floor((x[i] - x0) / cut));
			const gy = Math.min(gh - 1, Math.floor((y[i] - y0) / cut));
			cellOf[i] = gy * gw + gx;
			count[cellOf[i]]++;
		}
		start[0] = 0;
		for (let c = 0; c < cells; c++) start[c + 1] = start[c] + count[c];
		count.fill(0, 0, cells);
		for (let i = 0; i < n; i++) {
			const c = cellOf[i];
			order[start[c] + count[c]++] = i;
		}

		// repulsion and collision between nodes in the same or neighbouring cells; each pair of
		// cells is visited once (the cell itself and four of its eight neighbours)
		const ca = charge * alpha;
		for (let gy = 0; gy < gh; gy++)
			for (let gx = 0; gx < gw; gx++) {
				const c = gy * gw + gx;
				const a0 = start[c];
				const a1 = start[c + 1];
				if (a0 === a1) continue;
				for (let k = -1; k < 4; k++) {
					let b0: number;
					let b1: number;
					if (k < 0) {
						b0 = a0;
						b1 = a1;
					} else {
						const xx = gx + NX[k];
						const yy = gy + NY[k];
						if (xx < 0 || xx >= gw || yy >= gh) continue;
						const cc = yy * gw + xx;
						b0 = start[cc];
						b1 = start[cc + 1];
					}
					for (let p = a0; p < a1; p++) {
						const i = order[p];
						const xi = x[i];
						const yi = y[i];
						const ri = r[i];
						for (let q = k < 0 ? p + 1 : b0; q < b1; q++) {
							const j = order[q];
							let dx = x[j] - xi;
							let dy = y[j] - yi;
							let l2 = dx * dx + dy * dy;
							if (l2 >= cut2) continue;
							if (l2 < 1e-9) {
								dx = rand() * 1e-3;
								dy = rand() * 1e-3;
								l2 = dx * dx + dy * dy;
							}
							// repulsion, as d3.forceManyBody with strength -18 (short range only)
							const w = ca / (l2 > 1 ? l2 : 1);
							const fx = dx * w;
							const fy = dy * w;
							// collision, as d3.forceCollide with radius r + 1.2
							const rj = r[j];
							const rr = ri + rj + 2.4;
							if (l2 < rr * rr) {
								const l = Math.sqrt(l2);
								const kk = ((rr - l) / l) * 0.5;
								const fi = (rj * rj) / (ri * ri + rj * rj);
								vx[i] -= dx * kk * fi;
								vy[i] -= dy * kk * fi;
								vx[j] += dx * kk * (1 - fi);
								vy[j] += dy * kk * (1 - fi);
							}
							vx[i] -= fx;
							vy[i] -= fy;
							vx[j] += fx;
							vy[j] += fy;
						}
					}
				}
			}
		// large nodes: collisions with nodes beyond the repulsion range
		for (const i of big) {
			const c = cellOf[i];
			const gx = c % gw;
			const gy = (c - gx) / gw;
			for (let yy = Math.max(0, gy - reach); yy <= Math.min(gh - 1, gy + reach); yy++)
				for (let xx = Math.max(0, gx - reach); xx <= Math.min(gw - 1, gx + reach); xx++) {
					const cc = yy * gw + xx;
					for (let q = start[cc]; q < start[cc + 1]; q++) {
						const j = order[q];
						if (j === i || (isBig[j] && j < i)) continue;
						const dx = x[j] - x[i];
						const dy = y[j] - y[i];
						const l2 = dx * dx + dy * dy;
						if (l2 < cut2) continue;
						const rr = r[i] + r[j] + 2.4;
						if (l2 >= rr * rr) continue;
						const l = Math.sqrt(l2);
						const kk = ((rr - l) / l) * 0.5;
						const fi = (r[j] * r[j]) / (r[i] * r[i] + r[j] * r[j]);
						vx[i] -= dx * kk * fi;
						vy[i] -= dy * kk * fi;
						vx[j] += dx * kk * (1 - fi);
						vy[j] += dy * kk * (1 - fi);
					}
				}
		}

		// a weak pull to the centre, then integrate with d3's velocity decay
		for (let i = 0; i < n; i++) {
			vx[i] += (cx - x[i]) * 0.045 * alpha;
			vy[i] += (cy - y[i]) * 0.06 * alpha;
			vx[i] *= 0.6;
			vy[i] *= 0.6;
			x[i] += vx[i];
			y[i] += vy[i];
		}
	}

	// a few passes that move overlapping nodes apart directly, so the picture has no overlaps
	for (let pass = 0; pass < 6; pass++) {
		let x0 = Infinity;
		let y0 = Infinity;
		let x1 = -Infinity;
		let y1 = -Infinity;
		for (let i = 0; i < n; i++) {
			if (x[i] < x0) x0 = x[i];
			if (x[i] > x1) x1 = x[i];
			if (y[i] < y0) y0 = y[i];
			if (y[i] > y1) y1 = y[i];
		}
		const cell = 2 * rmax + 2.4;
		const gw = Math.max(1, Math.min(512, Math.floor((x1 - x0) / cell) + 1));
		const gh = Math.max(1, Math.min(512, Math.floor((y1 - y0) / cell) + 1));
		const buckets = new Map<number, number[]>();
		for (let i = 0; i < n; i++) {
			const key =
				Math.min(gh - 1, Math.floor((y[i] - y0) / cell)) * gw +
				Math.min(gw - 1, Math.floor((x[i] - x0) / cell));
			const b = buckets.get(key);
			if (b) b.push(i);
			else buckets.set(key, [i]);
		}
		let moved = 0;
		for (let i = 0; i < n; i++) {
			const gx = Math.min(gw - 1, Math.floor((x[i] - x0) / cell));
			const gy = Math.min(gh - 1, Math.floor((y[i] - y0) / cell));
			for (let yy = Math.max(0, gy - 1); yy <= Math.min(gh - 1, gy + 1); yy++)
				for (let xx = Math.max(0, gx - 1); xx <= Math.min(gw - 1, gx + 1); xx++) {
					const b = buckets.get(yy * gw + xx);
					if (!b) continue;
					for (const j of b) {
						if (j <= i) continue;
						const dx = x[j] - x[i];
						const dy = y[j] - y[i];
						const rr = r[i] + r[j] + 1.2;
						const l2 = dx * dx + dy * dy;
						if (l2 >= rr * rr || l2 < 1e-12) continue;
						const l = Math.sqrt(l2);
						const k = (rr - l) / l;
						const fi = (r[j] * r[j]) / (r[i] * r[i] + r[j] * r[j]);
						x[i] -= dx * k * fi;
						y[i] -= dy * k * fi;
						x[j] += dx * k * (1 - fi);
						y[j] += dy * k * (1 - fi);
						moved++;
					}
				}
		}
		if (!moved) break;
	}

	// fit to the box
	let x0 = Infinity;
	let x1 = -Infinity;
	let y0 = Infinity;
	let y1 = -Infinity;
	for (let i = 0; i < n; i++) {
		x0 = Math.min(x0, x[i] - r[i]);
		x1 = Math.max(x1, x[i] + r[i]);
		y0 = Math.min(y0, y[i] - r[i]);
		y1 = Math.max(y1, y[i] + r[i]);
	}
	const k = Math.min((W - 20) / (x1 - x0 || 1), (H - 20) / (y1 - y0 || 1), 1.6);
	const ox = (W - k * (x1 - x0)) / 2 - k * x0;
	const oy = (H - k * (y1 - y0)) / 2 - k * y0;
	for (let i = 0; i < n; i++) {
		x[i] = x[i] * k + ox;
		y[i] = y[i] * k + oy;
		r[i] = Math.max(1.2, r[i] * Math.min(1, k * 1.1));
	}
	return { x, y, r };
}

/** The first two principal components of a set of points: a starting layout for Ball Mapper. */
export function pca2(points: ArrayLike<ArrayLike<number>>): [number, number][] {
	const n = points.length;
	if (!n) return [];
	const d = points[0].length;
	const mu = new Float64Array(d);
	for (let i = 0; i < n; i++) for (let k = 0; k < d; k++) mu[k] += points[i][k] / n;
	const S = Array.from({ length: d }, () => new Float64Array(d));
	for (let i = 0; i < n; i++)
		for (let a = 0; a < d; a++) {
			const za = points[i][a] - mu[a];
			for (let b = a; b < d; b++) S[a][b] += (za * (points[i][b] - mu[b])) / n;
		}
	for (let a = 0; a < d; a++) for (let b = 0; b < a; b++) S[a][b] = S[b][a];
	const power = (defl: Float64Array | null) => {
		let v = new Float64Array(d).map((_, i) => 1 / (i + 1.5));
		for (let it = 0; it < 120; it++) {
			const w = new Float64Array(d);
			for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) w[a] += S[a][b] * v[b];
			if (defl) {
				let dd = 0;
				for (let a = 0; a < d; a++) dd += w[a] * defl[a];
				for (let a = 0; a < d; a++) w[a] -= dd * defl[a];
			}
			let nn = 0;
			for (let a = 0; a < d; a++) nn += w[a] * w[a];
			nn = Math.sqrt(nn) || 1;
			v = w.map((t) => t / nn);
		}
		return v;
	};
	const e1 = power(null);
	const e2 = d > 1 ? power(e1) : new Float64Array(d);
	const out: [number, number][] = [];
	for (let i = 0; i < n; i++) {
		let p = 0;
		let q = 0;
		for (let k = 0; k < d; k++) {
			const z = points[i][k] - mu[k];
			p += z * e1[k];
			q += z * e2[k];
		}
		out.push([p, q]);
	}
	return out;
}
