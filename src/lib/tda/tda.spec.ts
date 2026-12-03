import { describe, expect, it } from 'vitest';
import fixtures from './fixtures/ripser.json';
import { rips, finite, ripsDistances, distanceMatrix } from './rips';
import { landscapeNorm, landscapeNormNumeric } from './summaries';
import { ballMapper, ballMapperGrid } from './ballmapper';
import { layoutGraph } from '../graphLayout';
import { eigSym, pca } from './linalg';

type Fixture = { points: number[][]; h0: number[][]; h1: number[][] };

// ripser computes in float32-ish precision; compare loosely and only non-trivial bars
const sortPairs = (p: number[][]) =>
	p
		.filter(([b, d]) => d - b > 1e-9)
		.map(([b, d]) => [+b.toFixed(5), +d.toFixed(5)])
		.sort((x, y) => x[0] - y[0] || x[1] - y[1]);

describe('Vietoris–Rips persistence matches ripser.py', () => {
	(fixtures as Fixture[]).forEach((f, i) => {
		it(`fixture ${i} (n=${f.points.length}, d=${f.points[0].length})`, () => {
			const dg = rips(f.points);
			const h0 = sortPairs(finite(dg.h0).map((p) => [p.birth, p.death]));
			const h1 = sortPairs(finite(dg.h1).map((p) => [p.birth, p.death]));
			const r0 = sortPairs(f.h0);
			const r1 = sortPairs(f.h1);
			expect(h0.length).toBe(r0.length);
			expect(h1.length).toBe(r1.length);
			h0.forEach((p, k) => {
				expect(p[1]).toBeCloseTo(r0[k][1], 4);
			});
			h1.forEach((p, k) => {
				expect(p[0]).toBeCloseTo(r1[k][0], 4);
				expect(p[1]).toBeCloseTo(r1[k][1], 4);
			});
		});
	});
});

describe('landscape norm identity', () => {
	it('closed form equals numerical integration', () => {
		const f = (fixtures as Fixture[])[3];
		const dg = rips(f.points);
		for (const p of [1, 2]) {
			expect(landscapeNorm(dg.h1, p)).toBeCloseTo(landscapeNormNumeric(dg.h1, p, 20000), 4);
		}
	});
});

describe('helpers', () => {
	it('Ball Mapper covers every point', () => {
		const pts = (fixtures as Fixture[])[2].points;
		const g = ballMapper(pts, 1.0);
		const seen = new Set(g.nodes.flatMap((n) => n.members));
		expect(seen.size).toBe(pts.length);
	});
	it('the grid Ball Mapper gives the same graph as the reference one', () => {
		let s = 11;
		const u = () => (s = (s * 16807) % 2147483647) / 2147483647;
		for (const d of [2, 5, 7]) {
			const pts = Array.from({ length: 400 }, () => Array.from({ length: d }, () => u()));
			const order = pts.map((_, i) => i).sort(() => u() - 0.5);
			for (const eps of [0.06, 0.15, 0.4]) {
				expect(ballMapperGrid(pts, eps)).toEqual(ballMapper(pts, eps));
				expect(ballMapperGrid(pts, eps, order)).toEqual(ballMapper(pts, eps, order));
			}
		}
	});
	it('the graph layout is deterministic, finite and inside its box', () => {
		const r = [3, 5, 2, 8, 4, 6];
		const links: [number, number][] = [
			[0, 1],
			[1, 2],
			[2, 3],
			[3, 4],
			[4, 5],
			[5, 0]
		];
		const a = layoutGraph({ r, links, width: 300, height: 200, seed: 2 });
		const b = layoutGraph({ r, links, width: 300, height: 200, seed: 2 });
		expect(Array.from(a.x)).toEqual(Array.from(b.x));
		for (let i = 0; i < r.length; i++) {
			expect(a.x[i] - a.r[i]).toBeGreaterThanOrEqual(-1e-6);
			expect(a.x[i] + a.r[i]).toBeLessThanOrEqual(300 + 1e-6);
			expect(a.y[i] - a.r[i]).toBeGreaterThanOrEqual(-1e-6);
			expect(a.y[i] + a.r[i]).toBeLessThanOrEqual(200 + 1e-6);
		}
	});
	it('Jacobi eigenvalues of a diagonal-ish matrix', () => {
		const { values } = eigSym([
			[4, 1],
			[1, 3]
		]);
		expect(values[0]).toBeCloseTo((7 + Math.sqrt(5)) / 2, 8);
		expect(
			pca(
				[
					[0, 0],
					[1, 1],
					[2, 2]
				],
				1
			).values[0]
		).toBeCloseTo(2, 8);
	});
});

describe('flag complex of a weighted graph', () => {
	const INF = Infinity;
	const graph = (n: number, edges: [number, number, number][]) => {
		const D = new Float64Array(n * n).fill(INF);
		for (let i = 0; i < n; i++) D[i * n + i] = 0;
		for (const [i, j, w] of edges) {
			D[i * n + j] = w;
			D[j * n + i] = w;
		}
		return D;
	};
	it('an unfilled square is an essential loop born at its longest edge', () => {
		const d = ripsDistances(
			graph(4, [
				[0, 1, 1],
				[1, 2, 2],
				[2, 3, 3],
				[3, 0, 4]
			]),
			4
		);
		expect(d.h1.length).toBe(1);
		expect(d.h1[0].birth).toBe(4);
		expect(d.h1[0].death).toBe(Infinity);
	});
	it('a diagonal fills the square at its own weight', () => {
		const d = ripsDistances(
			graph(4, [
				[0, 1, 1],
				[1, 2, 2],
				[2, 3, 3],
				[3, 0, 4],
				[0, 2, 5]
			]),
			4
		);
		expect(d.h1.length).toBe(1);
		expect(d.h1[0].birth).toBe(4);
		expect(d.h1[0].death).toBe(5);
	});
	it('a full distance matrix gives the same diagram as the point cloud', () => {
		const pts = [
			[0, 0],
			[1, 0.1],
			[1.1, 1],
			[0, 1.2],
			[0.5, 0.4],
			[2, 2]
		];
		const a = rips(pts);
		const b = ripsDistances(distanceMatrix(pts), pts.length);
		expect(b.h1.map((p) => [p.birth, p.death])).toEqual(a.h1.map((p) => [p.birth, p.death]));
		expect(b.h0.length).toBe(a.h0.length);
	});
});
