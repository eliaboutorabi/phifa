/**
 * "In 2018, Gidea and Katz turned stock returns into shapes. Each window of fifty trading days, on
 * four US indices, becomes a cloud of fifty points in four dimensions. In the year before the
 * dot-com crash, and the year before Lehman, the variance of its landscape norm rose steadily."
 *
 * The S&P 500 since 1992 (log scale). The chart zooms into 2006–08 while a 50-day window slides
 * towards Lehman and its days gather into a cloud beside it, widening as volatility rises; then it
 * opens out on the two years before the dates Gidea and Katz studied.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter, lerp, clamp } from '../../lib/anim';
import { Eyebrow, Cite, panelStyle } from '../../components/ui';
import { REF } from '../../refs';
import { T } from './timeline';
import { D, yr, path } from './chart';

const SX = D.spx.date.map(yr);
const SV = D.spx.v;
const DAYS = D.days.date;
const DY = DAYS.map(yr);
const DP = D.days.p as [number, number][];
const sd = (k: 0 | 1) => Math.sqrt(DP.reduce((s, p) => s + p[k] * p[k], 0) / DP.length);
const SD = [sd(0), sd(1)];
const LEHMAN = DAYS.findIndex((d) => d >= D.gk.lehman);
const FIRST = DAYS.findIndex((d) => d >= '2006-10-02') - 49;
const W = 50;
// the rolling variance of the norm's residuals (the protocol of Gidea and Katz), from results-checked data
const TRX = D.trend.date.map(yr);
const TRV = D.trend.L1;
function trendPath(s: number, e: number, xa: number, xb: number, u: number) {
	const idx = TRX.map((v, i) => i).filter((i) => TRX[i] >= s && TRX[i] <= e);
	const vs = idx.map((i) => TRV[i]);
	const lo = Math.min(...vs),
		hi = Math.max(...vs);
	const n = Math.max(2, Math.round(idx.length * u));
	return path(
		idx.slice(0, n).map((i) => xa + ((TRX[i] - s) / (e - s)) * (xb - xa)),
		idx.slice(0, n).map((i) => SY1 - 8 - ((TRV[i] - lo) / (hi - lo || 1)) * (SY1 - SY0 - 16))
	);
}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = (d: string) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// the chart
const X0 = 150,
	X1 = 1120,
	Y0 = 250,
	Y1 = 640;
// the strip under it, for the variance of the norm
const SY0 = 700,
	SY1 = 810;
// the cloud
const CX = 1500,
	CY = 460,
	U = 44; // px per sd

export const Origin: React.FC<{ t: number }> = ({ t }) => {
	const a = T.in2018 - 0.5;
	const out = prog(t, T.rebuilt - 0.7, T.rebuilt, ease);
	if (t < a || out >= 1) return null;

	// domains: the whole sample, then 2006–08, then the two years before the dates of Gidea and Katz
	const zin = prog(t, T.each - 0.2, T.each + 1.3, easeInOut);
	const zout = prog(t, T.year - 0.4, T.year + 1.4, easeInOut);
	const dom = (full: number, mid: number, wide: number) => lerp(lerp(full, mid, zin), wide, zout);
	const d0 = dom(1992, 2006.35, 1996.5),
		d1 = dom(2027, 2008.85, 2009.6);
	const l0 = Math.log(dom(330, 820, 620)),
		l1 = Math.log(dom(9000, 1640, 1800));
	const x = (v: number) => X0 + ((v - d0) / (d1 - d0)) * (X1 - X0);
	const y = (v: number) => Y1 - ((Math.log(v) - l0) / (l1 - l0)) * (Y1 - Y0);
	const draw = prog(t, T.in2018 - 0.2, T.shapes + 0.4, easeInOut);
	const shown = SX.map((v, i) => (i / SX.length <= draw ? v : NaN));

	// the window slides from autumn 2006 to Lehman while the narration describes it
	const slide = prog(t, T.fifty, T.dims + 1.2, easeInOut);
	const k = Math.round(lerp(FIRST, LEHMAN - W + 1, slide)); // first day of the window
	const winOn = prog(t, T.fifty - 0.4, T.fifty + 0.3, easeOut) * (1 - zout);
	const cloudOn = prog(t, T.fifty - 0.3, T.fifty + 0.6, easeOut);
	const years = prog(t, T.dotcom - 0.5, T.dotcom + 0.4, easeOut);
	const years2 = prog(t, T.lehman - 0.5, T.lehman + 0.4, easeOut);
	const rose = prog(t, T.variance - 0.2, T.variance + 0.8, easeOut);

	const ticks = Array.from({ length: 34 }, (_, i) => 1993 + i);
	const clipW = X1 - X0;
	const gkYear = (d: string) => [yr(d) - 250 / 252, yr(d)] as const;
	const band = (d: string, on: number, label: string, sub: string) => {
		const [s, e] = gkYear(d);
		const xa = x(s),
			xb = x(e);
		return on > 0 ? (
			<g opacity={on}>
				<rect x={xa} y={Y0} width={xb - xa} height={Y1 - Y0} fill="rgba(216, 178, 110, 0.09)" />
				<rect x={xa} y={SY0} width={xb - xa} height={(SY1 - SY0) * rose} fill="rgba(242, 141, 182, 0.07)" />
				<line x1={xb} x2={xb} y1={Y0 - 14} y2={Y1 + (SY1 - Y1) * rose} stroke={C.goldBright} strokeDasharray="3 4" strokeWidth={1.4} />
				<text x={xb} y={Y0 - 44} fill={C.goldBright} fontFamily={F.ui} fontSize={17} textAnchor="middle">
					{label}
				</text>
				<text x={xb} y={Y0 - 22} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
					{sub}
				</text>
				{/* the variance of the norm over that year (their protocol), each scaled to its own range */}
				{rose > 0 && <path d={trendPath(s, e, xa, xb, rose)} fill="none" stroke={C.rose} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />}
			</g>
		) : null;
	};

	// the cloud: the days of the current window, entering and leaving at its ends
	const winDays = Array.from({ length: W }, (_, j) => k + j);
	const lastDay = DAYS[Math.min(DAYS.length - 1, k + W - 1)];

	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Where topology met finance
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<defs>
					<clipPath id="mkClip">
						<rect x={X0} y={Y0 - 80} width={clipW} height={SY1 - Y0 + 100} />
					</clipPath>
				</defs>
				<g clipPath="url(#mkClip)">
					{/* year ticks */}
					{ticks.map((v) => {
						const xv = x(v);
						const op =
							v % 5 === 0
								? 1
								: Math.max(v >= 2006 && v <= 2008 ? zin * (1 - zout) : 0, v >= 1997 && v <= 2009 ? zout : 0);
						return op > 0 ? (
							<g key={v} opacity={op * prog(t, a, a + 0.8)}>
								<line x1={xv} x2={xv} y1={Y1} y2={Y1 + 7} stroke={C.inkFaint} />
								<text x={xv} y={Y1 + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
									{v}
								</text>
							</g>
						) : null;
					})}
					{band(D.gk.dotcom, years, 'Dot-com peak', fmt(D.gk.dotcom))}
					{band(D.gk.lehman, years2, 'Lehman', fmt(D.gk.lehman))}
					{/* the index */}
					<path d={path(shown.map(x), SV.map(y))} fill="none" stroke={C.ink} strokeOpacity={0.85} strokeWidth={1.6} strokeLinejoin="round" />
					{/* the window */}
					{winOn > 0 && (
						<g opacity={winOn}>
							<rect x={x(DY[k])} y={Y0} width={Math.max(2, x(DY[k + W - 1]) - x(DY[k]))} height={Y1 - Y0} fill="rgba(95, 214, 207, 0.1)" stroke={C.teal} strokeOpacity={0.7} />
							<text x={(x(DY[k]) + x(DY[k + W - 1])) / 2} y={Y0 + 26} fill={C.teal} fontFamily={F.ui} fontSize={15} textAnchor="middle">
								50 days
							</text>
						</g>
					)}
				</g>
				<line x1={X0} x2={X1} y1={Y1} y2={Y1} stroke={C.line} opacity={prog(t, a, a + 0.8)} />
				<text x={X0} y={Y0 - 92} fill={C.inkDim} fontFamily={F.ui} fontSize={17} opacity={prog(t, a, a + 0.8) * (1 - zout)}>
					S&amp;P 500, log scale
				</text>
				{/* the variance label, once both years are lit */}
				<text x={X0} y={SY1 + 34} fill={C.rose} fontFamily={F.ui} fontSize={18} opacity={rose}>
					The variance of the landscape norm over the year before each date, as Gidea and Katz measured it
				</text>
			</svg>
			{/* the cloud */}
			<div style={{ position: 'absolute', left: CX - 280, top: Y0 - 30, width: 560, height: Y1 - Y0 + 60, ...panelStyle, opacity: cloudOn }} />
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: cloudOn }}>
				<line x1={CX - 250} x2={CX + 250} y1={CY} y2={CY} stroke={C.lineFaint} />
				<line x1={CX} x2={CX} y1={Y0 + 10} y2={Y1 - 10} stroke={C.lineFaint} />
				{winDays.map((i, j) => {
					const p = DP[i];
					if (!p) return null;
					// the newest days glow briefly as they enter
					const fresh = clamp(1 - (W - 1 - j) / 4);
					return (
						<circle
							key={DAYS[i]}
							cx={CX + clamp((p[0] / SD[0]) * U, -260, 260)}
							cy={CY - clamp((p[1] / SD[1]) * U, -160, 160)}
							r={4.4 + 1.6 * fresh * slide * (1 - zout)}
							fill={fresh > 0.5 && slide < 1 ? C.goldPale : C.cloudPoint}
							opacity={0.92}
						/>
					);
				})}
				<text x={CX - 250} y={Y0 + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
					50 days × 4 indices = 50 points in ℝ⁴
				</text>
				<text x={CX - 250} y={Y0 + 30} fill={C.teal} fontFamily={F.ui} fontSize={15}>
					window ending {fmt(lastDay)}
				</text>
				<text x={CX + 250} y={Y1 + 18} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
					first two principal axes, each in its own sd
				</text>
			</svg>
			<div style={{ position: 'absolute', left: X0, top: SY0, width: X1 - X0, fontFamily: F.body, fontStyle: 'italic', fontSize: 26, lineHeight: 1.45, color: C.inkDim, opacity: prog(t, T.cloud - 0.4, T.cloud + 0.4) * (1 - prog(t, T.year - 0.6, T.year)) }}>
				One point per day, one coordinate per index: the window’s shape is the cloud’s shape.
			</div>
			<Cite size={15} style={{ position: 'absolute', left: X0, top: 900, ...enter(t, T.in2018 + 0.4, 0.8, 8, 4) }}>
				{REF.gidea2018}
			</Cite>
		</AbsoluteFill>
	);
};
