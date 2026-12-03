import { describe, expect, it } from 'vitest';
import { rng, gaussian } from '#lib/tda/index.js';
import { logisticScores, scoreBins, shuffleWithin } from './stats';

describe('logisticScores', () => {
	it('recovers a known logistic model', () => {
		const u = rng(7);
		const X: number[][] = [];
		const y: number[] = [];
		const truth = (x: number[]) => 1 / (1 + Math.exp(-(-1 + 2 * x[0] - x[1])));
		for (let i = 0; i < 4000; i++) {
			const x = [gaussian(u), gaussian(u)];
			X.push(x);
			y.push(u() < truth(x) ? 1 : 0);
		}
		const p = logisticScores(X, y);
		const err = p.reduce((s, v, i) => s + Math.abs(v - truth(X[i])), 0) / p.length;
		expect(err).toBeLessThan(0.02);
		// the fitted model reproduces the base rate (score equation for the intercept)
		const mp = p.reduce((a, b) => a + b, 0) / p.length;
		const my = y.reduce((a, b) => a + b, 0) / y.length;
		expect(Math.abs(mp - my)).toBeLessThan(1e-6);
	});
});

describe('label permutations', () => {
	it('keep the number of positives in every bin', () => {
		const u = rng(3);
		const score = Array.from({ length: 1000 }, () => u());
		const y = score.map((s) => (u() < s ? 1 : 0));
		const bins = scoreBins(score, 20);
		expect(bins.reduce((s, b) => s + b.length, 0)).toBe(1000);
		const z = shuffleWithin(y, bins, 11);
		for (const b of bins) expect(b.reduce((s, i) => s + z[i], 0)).toBe(b.reduce((s, i) => s + y[i], 0));
		expect(z).not.toEqual(y);
	});
});
