import { describe, expect, it } from 'vitest';
import { quantile } from './flow';
import { LENGTHS, makeEconomy, plant, rates, sweep } from './world';

// The claims the Study 5 page makes about its playground, checked on many economies.
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1);

describe('Study 5 playground', { timeout: 60000 }, () => {
	it('is deterministic for a seed', () => {
		const a = makeEconomy(3),
			b = makeEconomy(3);
		expect(a.transfers).toEqual(b.transfers);
		expect(a.accounts.map((p) => [p.x, p.y])).toEqual(b.accounts.map((p) => [p.x, p.y]));
		expect(a.tours).toEqual(b.tours);
	});

	it('lays every account out inside the box and offers several ring positions', () => {
		for (const seed of SEEDS) {
			const e = makeEconomy(seed, 680, 430);
			for (const p of e.accounts) {
				expect(p.x).toBeGreaterThanOrEqual(0);
				expect(p.x).toBeLessThanOrEqual(680);
				expect(p.y).toBeGreaterThanOrEqual(0);
				expect(p.y).toBeLessThanOrEqual(430);
			}
			expect(e.tours.length).toBeGreaterThanOrEqual(2);
		}
	});

	// the sweeps of every economy, computed once
	const S = SEEDS.map((seed) => {
		const e = makeEconomy(seed);
		return { e, m0: sweep(e, 0, true), m1: sweep(e, 1, true), m2: sweep(e, 2, true) };
	});
	const avg = (f: (s: (typeof S)[number]) => number) => S.reduce((a, s) => a + f(s), 0) / S.length;

	it('exact cycles see a closed ring of up to five transfers and (almost) none longer', () => {
		for (const { m0, m1, m2 } of S) {
			for (const r of m0) if (r.L <= 5) expect(r.exact).toBe(1);
			// one pass-through account per hop doubles the length: only a round trip stays visible
			expect(m1[0].exact).toBe(1);
			// beyond five transfers a ring transfer is on a short cycle only if ordinary payments
			// happen to close one through it
			for (const r of [...m0.filter((r) => r.L > 5), ...m1.slice(1), ...m2])
				expect(r.exact).toBeLessThan(0.05);
		}
		expect(avg((s) => s.m0.find((r) => r.L === 6)!.exact)).toBeLessThan(0.01);
	});

	it('strongly connected components see a closed ring at every length, an open one rarely', () => {
		for (const { m0, m1, m2 } of S) for (const r of [...m0, ...m1, ...m2]) expect(r.scc).toBe(1);
		const open = avg(
			(s) =>
				LENGTHS.reduce(
					(a, L) => a + rates(plant(s.e, { length: L, mules: 0, closed: false })).ring.scc,
					0
				) / LENGTHS.length
		);
		expect(open).toBeLessThan(0.1);
		for (const s of S)
			for (const L of LENGTHS)
				expect(rates(plant(s.e, { length: L, mules: 0, closed: false })).ring.exact).toBe(0);
	});

	it('little of a ring’s flow runs downhill, at any length, while ordinary flow mostly does', () => {
		const ring: number[] = [],
			ord: number[] = [];
		for (const { e } of S)
			for (const L of [3, 6, 12])
				for (const m of [0, 1]) {
					const sc = plant(e, { length: L, mules: m, closed: true });
					const rg: number[] = [],
						og: number[] = [];
					sc.transfers.forEach((_, i) => (sc.ring[i] ? rg : og).push(sc.F.hodge.grad[i]));
					ring.push(quantile(rg, 0.5));
					ord.push(quantile(og, 0.5));
					// the threshold is the 5th percentile of ordinary transfers
					expect(rates(sc).ordinary.hodge).toBeLessThanOrEqual(0.06);
				}
		expect(quantile(ring, 0.5)).toBeLessThan(0.15);
		expect(quantile(ord, 0.5)).toBeGreaterThan(0.85);
		// the Hodge flag rate does not fall with length (averaged over economies)
		const at = (L: number) => avg((s) => s.m0.find((r) => r.L === L)!.hodge);
		expect(at(12)).toBeGreaterThan(0.5);
		expect(at(12)).toBeGreaterThan(at(4) - 0.1);
		expect(avg((s) => s.m1[10].hodge)).toBeGreaterThan(0.5);
	});

	it('an open chain loses the directed detectors, but a long one keeps a low downhill share', () => {
		const open = (L: number) =>
			avg((s) => rates(plant(s.e, { length: L, mules: 0, closed: false })).ring.hodge);
		expect(open(12)).toBeGreaterThan(0.4);
		expect(open(12)).toBeGreaterThan(open(3));
	});

	it('is fast enough to recompute while a slider moves', () => {
		const e = makeEconomy(5);
		plant(e, { length: 12, mules: 2, closed: true });
		const t0 = performance.now();
		for (let i = 0; i < 10; i++) plant(e, { length: 12, mules: 2, closed: true });
		expect((performance.now() - t0) / 10).toBeLessThan(25);
	});
});
