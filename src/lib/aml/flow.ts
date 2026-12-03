/**
 * Study 5 in the browser: the graph features of `analysis/aml_features.py`, computed on one
 * window graph of transfers. Every function mirrors its Python counterpart, and `flow.spec.ts`
 * checks them against fixtures written by that code (`analysis/aml_web.py`).
 *
 *   exact cycles   the number of simple directed cycles of length 2..5 through the pair (u, v),
 *                  on the binary graph without self-transfers and hubs (as IBM's Graph Feature
 *                  Preprocessor counts them);
 *   SCC            whether u and v lie in one strongly connected component of that graph, that is,
 *                  on a common directed cycle of any length; and the return distance, the length
 *                  of the shortest directed cycle through the pair (up to 13);
 *   Hodge          the decomposition f = Bφ + r of the edge flow, with all transfers between two
 *                  accounts merged into one net flow per pair. Bφ is the gradient of a potential
 *                  over accounts and r, the projection of f on the cycle space ker Bᵀ (the first
 *                  homology of the graph), is the flow that goes round. For each transfer, the
 *                  circulating share |r| / gross and the gradient share |Bφ| / gross of its pair.
 */

/** One transfer: payer `s`, payee `d`, weight `w` (log1p of the amount, as in the paper). */
export interface FlowEdge {
	s: number;
	d: number;
	w: number;
}

export const HUB_CAP = 50;
export const MAX_CYCLE = 5;
export const MAX_RETURN = 12;

export interface HodgeResult {
	/** per transfer: |r| / gross of its pair (0 for a self-transfer) */
	circ: Float64Array;
	/** per transfer: |Bφ| / gross of its pair, the share that runs downhill (0 for a self-transfer) */
	grad: Float64Array;
	/** potential of each account (grounded at 0 at one account per connected component) */
	phi: Float64Array;
	/** ‖Bᵀr‖ / ‖Bᵀf‖: how far the residual is from divergence-free (should be ~1e-12) */
	relDiv: number;
	/** number of distinct account pairs after merging */
	pairs: number;
	/** first Betti number of the pair graph: pairs − accounts in it + connected components */
	b1: number;
	/** conjugate-gradient iterations used */
	iters: number;
}

/**
 * Least-squares potential and residual flow, as `hodge_residual` + `solve_potential` in Python:
 * opposite and parallel transfers are merged into one net flow per unordered pair, then
 * L φ = Bᵀ f is solved with L = BᵀB the graph Laplacian, grounded at one account per connected
 * component, by Jacobi-preconditioned conjugate gradients.
 */
export function hodge(n: number, edges: readonly FlowEdge[]): HodgeResult {
	const E = edges.length;
	const key = new Map<number, number>();
	const pa: number[] = [];
	const pb: number[] = [];
	const f: number[] = [];
	const gross: number[] = [];
	const pidx = new Int32Array(E).fill(-1);
	for (let i = 0; i < E; i++) {
		const { s, d, w } = edges[i];
		if (s === d) continue;
		const a = Math.min(s, d),
			b = Math.max(s, d);
		const k = a * n + b;
		let p = key.get(k);
		if (p === undefined) {
			p = pa.length;
			key.set(k, p);
			pa.push(a);
			pb.push(b);
			f.push(0);
			gross.push(0);
		}
		f[p] += s < d ? w : -w;
		gross[p] += Math.abs(w);
		pidx[i] = p;
	}
	const m = pa.length;
	// incidence: (Bφ)_p = φ[b] − φ[a]; Bᵀf at v = Σ_{p: b = v} f_p − Σ_{p: a = v} f_p
	const deg = new Float64Array(n);
	const nbr: number[][] = Array.from({ length: n }, () => []);
	for (let p = 0; p < m; p++) {
		deg[pa[p]]++;
		deg[pb[p]]++;
		nbr[pa[p]].push(pb[p]);
		nbr[pb[p]].push(pa[p]);
	}
	const rhs = new Float64Array(n);
	for (let p = 0; p < m; p++) {
		rhs[pb[p]] += f[p];
		rhs[pa[p]] -= f[p];
	}
	// ground one account per connected component of the pair graph
	const comp = new Int32Array(n).fill(-1);
	const free = new Uint8Array(n);
	let nComp = 0,
		nAct = 0;
	const stack: number[] = [];
	for (let v = 0; v < n; v++) {
		if (deg[v] === 0 || comp[v] >= 0) continue;
		comp[v] = nComp;
		stack.push(v);
		while (stack.length) {
			const x = stack.pop()!;
			nAct++;
			for (const y of nbr[x])
				if (comp[y] < 0) {
					comp[y] = nComp;
					free[y] = 1;
					stack.push(y);
				}
		}
		nComp++;
	}
	const Lmul = (x: Float64Array, out: Float64Array) => {
		for (let v = 0; v < n; v++) {
			if (!free[v]) {
				out[v] = 0;
				continue;
			}
			let s = deg[v] * x[v];
			for (const y of nbr[v]) s -= x[y];
			out[v] = s;
		}
	};
	const phi = new Float64Array(n);
	const r = new Float64Array(n);
	const z = new Float64Array(n);
	const q = new Float64Array(n);
	const dir = new Float64Array(n);
	for (let v = 0; v < n; v++) r[v] = free[v] ? rhs[v] : 0;
	let bnorm = 0;
	for (let v = 0; v < n; v++) bnorm += r[v] * r[v];
	bnorm = Math.sqrt(bnorm);
	let iters = 0;
	if (bnorm > 0) {
		for (let v = 0; v < n; v++) {
			z[v] = free[v] ? r[v] / deg[v] : 0;
			dir[v] = z[v];
		}
		let rz = 0;
		for (let v = 0; v < n; v++) rz += r[v] * z[v];
		const maxIt = 20 * n + 100;
		for (iters = 0; iters < maxIt; iters++) {
			Lmul(dir, q);
			let dq = 0;
			for (let v = 0; v < n; v++) dq += dir[v] * q[v];
			if (!(dq > 0)) break;
			const alpha = rz / dq;
			let rn = 0;
			for (let v = 0; v < n; v++) {
				phi[v] += alpha * dir[v];
				r[v] -= alpha * q[v];
				rn += r[v] * r[v];
			}
			if (Math.sqrt(rn) <= 1e-14 * bnorm) {
				iters++;
				break;
			}
			let rz2 = 0;
			for (let v = 0; v < n; v++) {
				z[v] = free[v] ? r[v] / deg[v] : 0;
				rz2 += r[v] * z[v];
			}
			const beta = rz2 / rz;
			rz = rz2;
			for (let v = 0; v < n; v++) dir[v] = z[v] + beta * dir[v];
		}
	}
	// residual flow per pair, and its divergence
	const res = new Float64Array(m);
	const div = new Float64Array(n);
	for (let p = 0; p < m; p++) {
		res[p] = f[p] - (phi[pb[p]] - phi[pa[p]]);
		div[pb[p]] += res[p];
		div[pa[p]] -= res[p];
	}
	let dn = 0,
		fn = 0;
	for (let v = 0; v < n; v++) {
		dn += div[v] * div[v];
		fn += rhs[v] * rhs[v];
	}
	const circ = new Float64Array(E);
	const grad = new Float64Array(E);
	for (let i = 0; i < E; i++) {
		const p = pidx[i];
		if (p < 0) continue;
		const g = Math.max(gross[p], 1e-12);
		circ[i] = Math.abs(res[p]) / g;
		grad[i] = Math.abs(f[p] - res[p]) / g;
	}
	return {
		circ,
		grad,
		phi,
		relDiv: fn > 0 ? Math.sqrt(dn / fn) : 0,
		pairs: m,
		b1: m - nAct + nComp,
		iters
	};
}

/** Sorted, de-duplicated out-neighbours on the binary graph without self-transfers and hubs. */
export interface HubFree {
	out: number[][];
	hub: Uint8Array;
}

/** Hubs: accounts with more than `cap` distinct counterparties (either direction) in the window. */
export function hubFree(n: number, edges: readonly FlowEdge[], cap = HUB_CAP): HubFree {
	const und: Set<number>[] = Array.from({ length: n }, () => new Set());
	for (const { s, d } of edges)
		if (s !== d) {
			und[s].add(d);
			und[d].add(s);
		}
	const hub = new Uint8Array(n);
	for (let v = 0; v < n; v++) hub[v] = und[v].size > cap ? 1 : 0;
	const sets: Set<number>[] = Array.from({ length: n }, () => new Set());
	for (const { s, d } of edges) if (s !== d && !hub[s] && !hub[d]) sets[s].add(d);
	return { out: sets.map((s) => [...s].sort((a, b) => a - b)), hub };
}

/** Strongly connected components (iterative Tarjan); returns a component label per account. */
export function scc(out: readonly number[][]): Int32Array {
	const n = out.length;
	const index = new Int32Array(n).fill(-1);
	const low = new Int32Array(n);
	const onStack = new Uint8Array(n);
	const label = new Int32Array(n).fill(-1);
	const st: number[] = [];
	const call: number[] = [];
	const it = new Int32Array(n);
	let idx = 0,
		nl = 0;
	for (let s0 = 0; s0 < n; s0++) {
		if (index[s0] >= 0) continue;
		call.push(s0);
		index[s0] = low[s0] = idx++;
		st.push(s0);
		onStack[s0] = 1;
		while (call.length) {
			const v = call[call.length - 1];
			if (it[v] < out[v].length) {
				const w = out[v][it[v]++];
				if (index[w] < 0) {
					index[w] = low[w] = idx++;
					st.push(w);
					onStack[w] = 1;
					call.push(w);
				} else if (onStack[w]) low[v] = Math.min(low[v], index[w]);
			} else {
				call.pop();
				if (call.length) {
					const u = call[call.length - 1];
					low[u] = Math.min(low[u], low[v]);
				}
				if (low[v] === index[v]) {
					let w: number;
					do {
						w = st.pop()!;
						onStack[w] = 0;
						label[w] = nl;
					} while (w !== v);
					nl++;
				}
			}
		}
	}
	return label;
}

/**
 * Simple directed cycles through the pair u → v of lengths 2..maxLen (index 0 is length 2), by
 * depth-first enumeration of simple paths v ⇝ u, as `_pair_cycles` in Python. Zero if the
 * graph has no edge u → v.
 */
export function cyclesThrough(
	out: readonly number[][],
	u: number,
	v: number,
	maxLen = MAX_CYCLE
): number[] {
	const counts: number[] = new Array<number>(maxLen - 1).fill(0);
	if (u === v || !out[u].includes(v)) return counts;
	const maxd = maxLen - 1;
	const path = [v];
	const walk = (x: number, d: number) => {
		for (const y of out[x]) {
			if (y === u) {
				counts[d]++;
				continue;
			}
			if (d + 1 >= maxd || path.includes(y)) continue;
			path.push(y);
			walk(y, d + 1);
			path.pop();
		}
	};
	walk(v, 0);
	return counts;
}

/** Shortest directed path v ⇝ u of at most `maxRet` steps, plus the edge u → v; 0 if none. */
export function returnDistance(
	out: readonly number[][],
	u: number,
	v: number,
	maxRet = MAX_RETURN
): number {
	if (u === v) return 0;
	const dist = new Map<number, number>([[v, 0]]);
	let frontier = [v];
	for (let d = 0; d < maxRet && frontier.length; d++) {
		const next: number[] = [];
		for (const x of frontier)
			for (const y of out[x]) {
				if (y === u) return d + 2;
				if (!dist.has(y)) {
					dist.set(y, d + 1);
					next.push(y);
				}
			}
		frontier = next;
	}
	return 0;
}

export interface TransferFeatures {
	/** simple cycles of length 2..5 through the pair (sum) */
	cyc: Int32Array;
	/** payer and payee in one strongly connected component (hub-free graph) */
	sccSame: Uint8Array;
	/** size of that component (1 if not the same) */
	sccSize: Int32Array;
	/** length of the shortest directed cycle through the pair, 0 if none up to 13 */
	ret: Int32Array;
	hodge: HodgeResult;
	ms: number;
}

/** Every Study 5 graph feature the playground shows, for every transfer of the window. */
export function features(n: number, edges: readonly FlowEdge[]): TransferFeatures {
	const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
	const { out, hub } = hubFree(n, edges);
	const lab = scc(out);
	const size = new Int32Array(n);
	for (let v = 0; v < n; v++) size[lab[v]]++;
	const E = edges.length;
	const cyc = new Int32Array(E);
	const sccSame = new Uint8Array(E);
	const sccSize = new Int32Array(E).fill(1);
	const ret = new Int32Array(E);
	const memo = new Map<number, [number, number]>();
	for (let i = 0; i < E; i++) {
		const { s, d } = edges[i];
		if (s === d || hub[s] || hub[d]) continue;
		const same = lab[s] === lab[d];
		sccSame[i] = same ? 1 : 0;
		if (same) sccSize[i] = size[lab[s]];
		const k = s * n + d;
		let m = memo.get(k);
		if (!m) {
			const c = cyclesThrough(out, s, d).reduce((a, b) => a + b, 0);
			m = [c, same ? returnDistance(out, s, d) : 0];
			memo.set(k, m);
		}
		cyc[i] = m[0];
		ret[i] = m[1];
	}
	const h = hodge(n, edges);
	const ms = typeof performance !== 'undefined' ? performance.now() - t0 : 0;
	return { cyc, sccSame, sccSize, ret, hodge: h, ms };
}

/** Quantile with linear interpolation (numpy's default). */
export function quantile(xs: ArrayLike<number>, q: number): number {
	const a = Array.from(xs).sort((x, y) => x - y);
	if (!a.length) return NaN;
	const pos = (a.length - 1) * q;
	const lo = Math.floor(pos),
		hi = Math.ceil(pos);
	return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}
