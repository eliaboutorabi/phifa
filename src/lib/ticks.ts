import { scaleLinear } from 'd3-scale';

export interface Tick {
	v: number;
	s: string;
}

/**
 * Round-number ticks from 0 to `max`, all written alike: fixed decimals, or (for tiny scales)
 * multiples of one power of ten, so an axis never mixes "5e-3" with "0.011".
 */
export function niceTicks(max: number, count = 4): Tick[] {
	if (!(max > 0) || !Number.isFinite(max)) return [{ v: 0, s: '0' }];
	const sc = scaleLinear().domain([0, max]);
	const vs = sc.ticks(count).filter((v) => v <= max * (1 + 1e-9));
	const step = vs.length > 1 ? vs[1] - vs[0] : max;
	if (step < 1e-3) {
		const e = Math.floor(Math.log10(step) + 1e-9);
		return vs.map((v) => ({
			v,
			s: v === 0 ? '0' : `${Math.round(v / 10 ** (e - 1)) / 10}e${e}`.replace('e-', 'e−')
		}));
	}
	const f = sc.tickFormat(count);
	return vs.map((v) => ({ v, s: v === 0 ? '0' : f(v).replace('-', '−') }));
}
