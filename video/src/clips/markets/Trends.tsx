/**
 * "Third, the famous trends. Under the original protocol, both replicate. But trends this strong are
 * common: against every other year in the sample, none is significant at five per cent. And the
 * norm's Gaussian expectation, which knows only the covariance, trends about as strongly before both
 * crashes. Before Lehman, that is rising volatility. Before the dot-com peak, it is changing
 * correlation."
 *
 * The 500-day rolling variance of each series' residuals after a Gaussian kernel smoother (the
 * protocol of Gidea and Katz), recomputed from the published series with the analysis's own code and
 * checked against results/markets.json; Kendall's τ over the 250 days before each date and its
 * placebo distribution over every 250-day stretch (Table 6).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, yr, path, linear, logScale, num } from './chart';

const TR = D.trend;
const TX = TR.date.map(yr);
const X0 = 150,
	X1 = 1150,
	Y0 = 290,
	Y1 = 690;
const x = linear(1997.4, 2009.3, X0, X1);
const y = logScale(0.004, 1.15, Y1, Y0);
const TAU = TR.tau;
const PL = TR.placebo;

// the placebo histogram
const HX0 = 1290,
	HX1 = 1760,
	HY0 = 330,
	HY1 = 640;
const hx = linear(-1, 1, HX0, HX1);
const HMAX = Math.max(...PL.hist);

export const Trends: React.FC<{ t: number }> = ({ t }) => {
	const a = T.third - 0.3;
	const out = prog(t, T.drawdowns - 0.7, T.drawdowns, ease);
	if (t < a || out >= 1) return null;
	const axes = prog(t, a, a + 0.7);
	const drawN = prog(t, T.third, T.under + 1.6, easeInOut);
	const bands = prog(t, T.under - 0.2, T.under + 0.6, easeOut);
	const tauN = prog(t, T.replicate - 0.4, T.replicate + 0.4, easeOut);
	const hist = prog(t, T.but - 0.2, T.but + 0.9, easeOut);
	const marks = prog(t, T.common - 0.2, T.common + 0.6, easeOut);
	const pv = prog(t, T.none - 0.3, T.none + 0.5, easeOut);
	const drawG = prog(t, T.knows - 0.1, T.trendsToo + 1.2, easeInOut);
	const tauG = prog(t, T.trendsToo - 0.2, T.trendsToo + 0.6, easeOut);
	const vol = prog(t, T.volatility - 0.2, T.volatility + 0.6, easeOut);
	const cor = prog(t, T.correlation - 0.2, T.correlation + 0.6, easeOut);
	const n = (u: number) => Math.round(u * TX.length);

	const events = [
		{ key: 'dotcom', date: D.gk.dotcom, label: 'Dot-com peak', why: 'changing correlation', whyOn: cor, rv: TAU.rv_dotcom.tau },
		{ key: 'lehman', date: D.gk.lehman, label: 'Lehman', why: 'rising volatility', whyOn: vol, rv: TAU.rv_lehman.tau }
	] as const;

	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Third · the famous trends
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={axes}>
					{[1998, 2000, 2002, 2004, 2006, 2008].map((v) => (
						<g key={v}>
							<line x1={x(v)} x2={x(v)} y1={Y1} y2={Y1 + 7} stroke={C.inkFaint} />
							<text x={x(v)} y={Y1 + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
								{v}
							</text>
						</g>
					))}
					<line x1={X0} x2={X1} y1={Y1} y2={Y1} stroke={C.line} />
					<text x={X0} y={Y0 - 50} fill={C.inkDim} fontFamily={F.ui} fontSize={17}>
						500-day rolling variance, detrended as in the original (log scale)
					</text>
				</g>
				{events.map((e) => {
					const xe = x(yr(e.date)),
						xs = x(yr(e.date) - 250 / 252);
					const tn = TAU[`L1_${e.key}`],
						tg = TAU[`gauss_${e.key}`];
					return (
						<g key={e.key} opacity={bands}>
							<rect x={xs} y={Y0 - 20} width={xe - xs} height={Y1 - Y0 + 20} fill="rgba(216, 178, 110, 0.08)" />
							<line x1={xe} x2={xe} y1={Y0 - 20} y2={Y1} stroke={C.goldBright} strokeDasharray="3 4" strokeWidth={1.3} />
							<text x={xe + 8} y={Y0 - 4} fill={C.goldBright} fontFamily={F.ui} fontSize={15}>
								{e.label}
							</text>
							<g opacity={tauN}>
								<text x={xs + 6} y={Y1 + 64} fill={C.teal} fontFamily={F.ui} fontSize={17}>
									norm τ = {num(tn.tau)}
								</text>
							</g>
							<g opacity={tauG}>
								<text x={xs + 6} y={Y1 + 90} fill={C.goldBright} fontFamily={F.ui} fontSize={17}>
									expectation τ = {num(tg.tau)}
								</text>
							</g>
							<g opacity={e.whyOn}>
								<text x={xs + 6} y={Y1 + 128} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={30}>
									{e.why}
								</text>
								<text x={xs + 6} y={Y1 + 154} fill={C.inkFaint} fontFamily={F.ui} fontSize={14}>
									realised variance τ = {num(e.rv)}
								</text>
							</g>
						</g>
					);
				})}
				<path d={path(TX.slice(0, n(drawN)).map(x), TR.L1.slice(0, n(drawN)).map((v) => (v > 0 ? y(v) : NaN)))} fill="none" stroke={C.teal} strokeWidth={2} strokeLinejoin="round" />
				<path
					d={path(TX.slice(0, n(drawG)).map(x), TR.gauss.slice(0, n(drawG)).map((v) => (v > 0 ? y(v) : NaN)))}
					fill="none"
					stroke={C.goldBright}
					strokeWidth={2}
					strokeDasharray="6 4"
					strokeLinejoin="round"
				/>
			</svg>
			<div style={{ position: 'absolute', left: X0, top: 900, display: 'flex', gap: 34, fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: axes }}>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
					<span style={{ width: 28, height: 2, background: C.teal }} />
					of the H₁ landscape norm
				</span>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: drawG > 0 ? 1 : 0.3 }}>
					<span style={{ width: 28, height: 0, borderTop: `2px dashed ${C.goldBright}` }} />
					of its Gaussian expectation
				</span>
				<span>each relative to its own peak</span>
			</div>
			{/* the placebo */}
			<div style={{ position: 'absolute', left: HX0 - 40, top: HY0 - 80, width: HX1 - HX0 + 80, height: HY1 - HY0 + 200, ...panelStyle, opacity: hist }} />
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: hist }}>
				<text x={HX0} y={HY0 - 44} fill={C.gold} fontFamily={F.ui} fontSize={14} letterSpacing="0.16em">
					PLACEBO
				</text>
				<text x={HX0} y={HY0 - 20} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
					τ of the norm’s variance, all {PL.n.toLocaleString('en-US')} stretches of 250 days
				</text>
				{PL.hist.map((h, i) => {
					const xa = hx(PL.lo + (i * (PL.hi - PL.lo)) / PL.hist.length);
					const w = (HX1 - HX0) / PL.hist.length;
					const hh = (h / HMAX) * (HY1 - HY0 - 30) * hist;
					return <rect key={i} x={xa + 1} y={HY1 - hh} width={w - 2} height={hh} fill={C.inkDim} opacity={0.35} />;
				})}
				<line x1={HX0} x2={HX1} y1={HY1} y2={HY1} stroke={C.line} />
				{[-1, 0, 1].map((v) => (
					<text key={v} x={hx(v)} y={HY1 + 24} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
						{v < 0 ? '−1' : v}
					</text>
				))}
				<g opacity={marks}>
					<line x1={hx(PL.q90)} x2={hx(PL.q90)} y1={HY0 + 10} y2={HY1} stroke={C.inkFaint} strokeDasharray="2 3" />
					<text x={hx(PL.q90) - 6} y={HY0 + 6} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
						one in ten above
					</text>
					{events.map((e, i) => {
						const tn = TAU[`L1_${e.key}`];
						const xv = hx(tn.tau);
						return (
							<g key={e.key}>
								<line x1={xv} x2={xv} y1={HY1 - 210 + i * 40} y2={HY1} stroke={C.teal} strokeWidth={2} />
								<circle cx={xv} cy={HY1 - 210 + i * 40} r={4.5} fill={C.teal} />
								<text x={xv - 10} y={HY1 - 206 + i * 40} fill={C.teal} fontFamily={F.ui} fontSize={14} textAnchor="end">
									{e.label}
								</text>
								<text x={HX0} y={HY1 + 66 + i * 26} fill={C.ink} fontFamily={F.ui} fontSize={16} opacity={pv}>
									{e.label}: placebo <tspan fontStyle="italic">p</tspan> = {num(tn.p)}
								</text>
							</g>
						);
					})}
				</g>
			</svg>
		</AbsoluteFill>
	);
};
