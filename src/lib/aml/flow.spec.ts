import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/flow.json';
import {
	cyclesThrough,
	features,
	hodge,
	hubFree,
	quantile,
	returnDistance,
	scc,
	type FlowEdge
} from './flow';

interface Fixture {
	case: Record<string, unknown>;
	n: number;
	edges: [number, number, number][];
	cyc: number[];
	cyc_by_len: number[][];
	scc_same: number[];
	scc_size: number[];
	ret: number[];
	hub: number[];
	circ: number[];
	grad: number[];
	circ_cnt: number[];
}

const ring = (L: number, w = 1, start = 0): FlowEdge[] =>
	Array.from({ length: L }, (_, i) => ({ s: start + i, d: start + ((i + 1) % L), w }));

describe('Study 5 features agree with the paper’s Python code (aml_features.window_features)', () => {
	(fixtures as unknown as Fixture[]).forEach((fx, k) => {
		it(`random window ${k + 1}: ${fx.edges.length} transfers`, () => {
			const edges = fx.edges.map(([s, d, v]) => ({ s, d, w: Math.log1p(v) }));
			const F = features(fx.n, edges);
			expect(Array.from(F.cyc)).toEqual(fx.cyc);
			expect(Array.from(F.sccSame)).toEqual(fx.scc_same);
			expect(Array.from(F.sccSize)).toEqual(fx.scc_size);
			expect(Array.from(F.ret)).toEqual(fx.ret);
			for (let i = 0; i < edges.length; i++) {
				expect(F.hodge.circ[i]).toBeCloseTo(fx.circ[i], 9);
				expect(F.hodge.grad[i]).toBeCloseTo(fx.grad[i], 9);
			}
			expect(F.hodge.relDiv).toBeLessThan(1e-11);
			// count-weighted flow, as the paper's hodge_cnt_edge_share
			const H = hodge(
				fx.n,
				fx.edges.map(([s, d]) => ({ s, d, w: 1 }))
			);
			for (let i = 0; i < edges.length; i++) expect(H.circ[i]).toBeCloseTo(fx.circ_cnt[i], 9);
			// cycles by length
			const { out, hub } = hubFree(fx.n, edges);
			fx.edges.forEach(([s, d], i) => {
				if (s === d || hub[s] || hub[d]) return;
				expect(cyclesThrough(out, s, d)).toEqual(fx.cyc_by_len[i]);
			});
			expect(Array.from(hub).some(Boolean)).toBe(fx.hub.some(Boolean));
		});
	});
});

describe('Study 5 features on hand-made graphs (as aml_verify.py, part A)', () => {
	it('triangle: one 3-cycle, one SCC of size 3, return distance 3, all flow circulates', () => {
		const F = features(3, ring(3));
		expect(Array.from(F.cyc)).toEqual([1, 1, 1]);
		expect(Array.from(F.sccSize)).toEqual([3, 3, 3]);
		expect(Array.from(F.ret)).toEqual([3, 3, 3]);
		for (const c of F.hodge.circ) expect(c).toBeCloseTo(1, 12);
		for (const g of F.hodge.grad) expect(g).toBeCloseTo(0, 12);
		expect(F.hodge.b1).toBe(1);
	});

	it('transitive triangle: no directed cycle, a third of each flow goes round', () => {
		const e = [
			{ s: 0, d: 1, w: 1 },
			{ s: 1, d: 2, w: 1 },
			{ s: 0, d: 2, w: 1 }
		];
		const F = features(3, e);
		expect(Array.from(F.cyc)).toEqual([0, 0, 0]);
		expect(Array.from(F.sccSame)).toEqual([0, 0, 0]);
		for (const c of F.hodge.circ) expect(c).toBeCloseTo(1 / 3, 12);
	});

	it('a path carries no circulation: gradient share 1', () => {
		const F = features(4, [
			{ s: 0, d: 1, w: 2 },
			{ s: 1, d: 2, w: 2 },
			{ s: 2, d: 3, w: 2 }
		]);
		for (const g of F.hodge.grad) expect(g).toBeCloseTo(1, 12);
		for (const c of F.hodge.circ) expect(c).toBeCloseTo(0, 12);
	});

	it('rings of length 3 to 12: circulating share 1 at every length; exact cycles stop at 5', () => {
		for (let L = 3; L <= 12; L++) {
			const F = features(L, ring(L, 3.7));
			for (const c of F.hodge.circ) expect(c).toBeCloseTo(1, 10);
			expect(F.cyc[0]).toBe(L <= 5 ? 1 : 0);
			expect(F.sccSame[0]).toBe(1);
			expect(F.ret[0]).toBe(L);
		}
	});

	it('a pass-through account in every hop: share stays 1, return distance doubles', () => {
		const L = 4;
		const e: FlowEdge[] = [];
		for (let i = 0; i < L; i++) {
			e.push({ s: i, d: L + i, w: 2 });
			e.push({ s: L + i, d: (i + 1) % L, w: 2 });
		}
		const F = features(2 * L, e);
		for (const c of F.hodge.circ) expect(c).toBeCloseTo(1, 10);
		expect(Array.from(F.cyc).every((c) => c === 0)).toBe(true);
		expect(Array.from(F.ret).every((r) => r === 2 * L)).toBe(true);
	});

	it('a round trip is a 2-cycle; with equal amounts its net flow is zero', () => {
		const F = features(2, [
			{ s: 0, d: 1, w: 5 },
			{ s: 1, d: 0, w: 5 }
		]);
		expect(Array.from(F.cyc)).toEqual([1, 1]);
		expect(F.hodge.circ[0]).toBeCloseTo(0, 12);
		expect(F.hodge.grad[0]).toBeCloseTo(0, 12);
	});

	it('cycles through a hub are not counted', () => {
		const e: FlowEdge[] = ring(3);
		for (let k = 0; k < 51; k++) e.push({ s: 0, d: 3 + k, w: 1 });
		const F = features(54, e);
		expect(F.cyc[0]).toBe(0);
		expect(F.sccSame[0]).toBe(0);
	});

	it('Tarjan, cycle enumeration and BFS agree on a small digraph', () => {
		// 0→1→2→0, 2→3→4→2, 4→5
		const out = [[1], [2], [0, 3], [4], [2, 5], []];
		const lab = scc(out);
		expect(lab[0]).toBe(lab[4]);
		expect(lab[5]).not.toBe(lab[0]);
		expect(cyclesThrough(out, 0, 1)).toEqual([0, 1, 0, 0]);
		expect(returnDistance(out, 3, 4)).toBe(3);
		expect(returnDistance(out, 4, 5)).toBe(0);
	});

	it('quantile interpolates linearly, as numpy does', () => {
		expect(quantile([1, 2, 3, 4], 0.05)).toBeCloseTo(1.15, 12);
		expect(quantile([3, 1, 2], 0.5)).toBe(2);
	});
});
