/** Small chart helpers for the market scenes: time and log scales, paths, nice ticks. */
import data from '../../data/markets.json';

export const D = data;

/** decimal year of an ISO date */
export const yr = (d: string) => {
	const y = +d.slice(0, 4),
		m = +d.slice(5, 7),
		dd = +d.slice(8, 10);
	return y + (m - 1) / 12 + (dd - 1) / 365;
};

export const linear = (d0: number, d1: number, r0: number, r1: number) => (v: number) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
export const logScale = (d0: number, d1: number, r0: number, r1: number) => {
	const l0 = Math.log(d0),
		l1 = Math.log(d1);
	return (v: number) => r0 + ((Math.log(v) - l0) / (l1 - l0)) * (r1 - r0);
};

/** an SVG path through points, skipping non-finite ones */
export function path(xs: number[], ys: number[]): string {
	let d = '',
		pen = false;
	for (let i = 0; i < xs.length; i++) {
		const x = xs[i],
			y = ys[i];
		if (!Number.isFinite(x) || !Number.isFinite(y)) {
			pen = false;
			continue;
		}
		d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
		pen = true;
	}
	return d;
}

/** percentages with one decimal and a true minus sign */
export const pct = (v: number, k = 1) => `${v < 0 ? '−' : ''}${Math.abs(100 * v).toFixed(k)}%`;
export const num = (v: number, k = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(k)}`;
