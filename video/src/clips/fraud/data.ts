/**
 * Clip 4's data (scripts/prepare-fraud.py) and the stage the Taiwanese firms are drawn on: the
 * first two principal axes of the five ranks, the same for firms and for the balls of the map.
 */
import raw from '../../data/fraud.json';

type Null = { mean: number; q95: number; p: number };
export const D = raw as unknown as {
	tw: {
		n: number;
		failed: number;
		xy: [number, number][];
		y: number[];
		srank: number[];
		zone: number[];
		example: { i: number; nn: number[]; failed: number[] };
		kshare: { obs_share_bankrupt_neighbours: number; null_mean: number; null_q95: number; lift: number; share_bankrupt_with_no_bankrupt_neighbour: number };
		base: number;
		zoneStats: { share_firms: number; bankrupt_rate_in_zone: number; share_of_bankrupt_in_zone: number; n_zone_balls: number; zone_ball_rate_quantiles: number[]; zone_balls_with_zero_bankrupt: number };
		moran15: { I: number; q95: number };
		dims: string[];
	};
	balls: { xy: [number, number][]; size: number[]; rate: number[]; score: number[]; zone: number[]; links: [number, number][] };
	zoneBalls: { id: number[]; rate: number[]; score: number[]; size: number[]; rho: number; empty: number };
	shuffles: [number, number][][];
	fraudMap: {
		xy: [number, number][];
		size: number[];
		rate: number[];
		accruals: number[];
		soft: number[];
		size_pct: number[];
		links: [number, number][];
		rateMax: number;
		profile: { dims: string[]; top: number[]; lower: number[] };
	};
	fraudStats: { n: number; misstated: number; mapN: number; years: [number, number]; morans_I: number; morans_I_null_q95: number; top_balls_fraud_capture: number; top_balls_firm_share: number; median_ball_size: number; n_edges: number };
	tests: { label: string; note?: string; map: string; obs: number; fmt: 'pct' | 'num'; labelNull: Null; scoreNull: Null }[];
	power: { cols: string[]; rows: { label: string; cells: [number, number | null][] }[]; observed: [number, number | null][]; reps: number };
	predict: {
		tdaAlone: [number, number];
		raw: number;
		fraud: { label: string; rus: { mean: number; lo: number; hi: number }; hgb: { mean: number; lo: number; hi: number } }[];
		failure: { label: string; d: number }[];
		foldSd: number;
		failBase: [number, number];
		testFrauds: number;
	};
};

/** the stage: the projection's unit square, 800 px to the unit, its left edge at x = 150 */
export const SX = 150,
	SY = 250,
	SU = 800;
export const YMAX = Math.max(...D.tw.xy.map((p) => p[1]));
export const sx = (x: number) => SX + x * SU;
export const sy = (y: number) => SY + (YMAX - y) * SU;

/** a number with a true minus sign */
export const num = (v: number, d = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
export const pct = (v: number, d = 1) => `${(100 * v).toFixed(d)}%`;
export const signed = (v: number, d = 3) => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d);
