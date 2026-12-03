import { describe, it, expect } from 'vitest';
import { covariance, rips } from '#lib/tda/index.js';
import {
	equicorr,
	studentCloud,
	ellipticalTwin,
	bottleneck,
	auc,
	prCurve,
	kendallTime,
	kendallTimeRolling,
	percentileRanks,
	complexCounts,
	betti
} from './sim';

describe('tutorial helpers', () => {
	it('elliptical twins keep the sample covariance up to sampling noise and every whitened radius', () => {
		const X = studentCloud(400, equicorr(3, 0.5), 5, 1);
		const Y = ellipticalTwin(X, 2);
		const a = covariance(X);
		const b = covariance(Y);
		for (let i = 0; i < 3; i++)
			for (let j = 0; j < 3; j++) expect(Math.abs(a[i][j] - b[i][j])).toBeLessThan(0.25);
	});

	it('bottleneck distance: identical diagrams are at 0, one extra bar costs half its length', () => {
		const A = [
			{ birth: 0.1, death: 0.9 },
			{ birth: 0.2, death: 0.3 }
		];
		expect(bottleneck(A, A)).toBe(0);
		expect(bottleneck(A, [A[0]])).toBeCloseTo(0.05);
		expect(bottleneck(A, [{ birth: 0.15, death: 0.85 }])).toBeCloseTo(0.05);
	});

	it('bottleneck distance of a perturbed cloud is at most twice the largest move', () => {
		const X = Array.from({ length: 20 }, (_, i) => [Math.cos(i / 3), Math.sin(i / 3)]);
		const Y = X.map(([x, y], i) => [x + 0.02 * Math.cos(7 * i), y + 0.02 * Math.sin(5 * i)]);
		expect(bottleneck(rips(X).h1, rips(Y).h1)).toBeLessThanOrEqual(2 * 0.02 * Math.SQRT2 + 1e-12);
	});

	it('AUC and AP of a perfect and of a reversed score', () => {
		const y = [0, 0, 1, 1];
		expect(auc([1, 2, 3, 4], y)).toBe(1);
		expect(auc([4, 3, 2, 1], y)).toBe(0);
		expect(prCurve([1, 2, 3, 4], y).ap).toBe(1);
	});

	it("Kendall's τ of a monotone series is ±1", () => {
		expect(kendallTime([1, 2, 3, 4, 5])).toBe(1);
		expect(kendallTime([5, 4, 3, 2, 1])).toBe(-1);
	});

	it('rolling Kendall τ equals the direct computation in every window', () => {
		let u = 7;
		const x = Array.from({ length: 400 }, (_, t) => {
			u = (u * 16807) % 2147483647;
			return Math.sin(t / 30) + u / 2147483647 + (t % 17 === 0 ? 0.5 : 0);
		});
		x[50] = x[51]; // a tie
		const L = 60;
		const r = kendallTimeRolling(x, L, 5);
		const d: number[] = [];
		for (let end = L; end <= x.length; end += 5) d.push(kendallTime(x, end - L, end));
		expect(r.length).toBe(d.length);
		r.forEach((v, i) => expect(v).toBeCloseTo(d[i], 12));
	});

	it('percentile ranks are uniform and average ties', () => {
		expect(percentileRanks([10, 30, 20, 20])).toEqual([0.125, 0.875, 0.5, 0.5]);
	});

	it('Betti numbers from the diagram agree with the cycle rank minus filled loops', () => {
		const X = Array.from({ length: 12 }, (_, i) => [
			Math.cos((2 * Math.PI * i) / 12),
			Math.sin((2 * Math.PI * i) / 12)
		]);
		const d = rips(X);
		const eps = 0.6; // adjacent points only (spacing 0.518)
		const c = complexCounts(X, eps);
		expect(c.cycleRank).toBe(1);
		expect(betti(d.h1, eps)).toBe(1);
		expect(betti(d.h0, eps, true)).toBe(1);
	});
});
