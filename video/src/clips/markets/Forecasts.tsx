/**
 * "Across forty-six drawdowns in ten markets, the trend test fires before seven, where chance alone
 * would give four or five. Out of sample, the norm adds nothing to the VIX, for drawdowns or for
 * next month's volatility."
 *
 * Every drawdown of 20% or more with enough history, by market and in date order, lit where the
 * norm's trend has a placebo p below 0.1 (results/markets_panel_events.csv); then the out-of-sample tests of the main universe (Table 8).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, pct, num } from './chart';
import { REF } from '../../refs';

const U = D.universes;
const P = D.pooled;
const O = D.oos;
const SHORT: Record<string, string> = {
	us: 'US',
	europe: 'Europe',
	asia: 'Asia-Pac.',
	americas: 'Americas',
	sectors: 'Sectors',
	stocks: 'Large caps',
	cross: 'Cross-asset',
	crypto: 'Crypto',
	spx_delay: 'S&P delay',
	btc_delay: 'Bitcoin delay'
};

export const Drawdowns: React.FC<{ t: number }> = ({ t }) => {
	const a = T.drawdowns - 0.3;
	const out = prog(t, T.out - 0.7, T.out, ease);
	if (t < a || out >= 1) return null;
	const fire = prog(t, T.seven - 0.4, T.seven + 0.5, easeOut);
	const chance = prog(t, T.chance - 0.3, T.chance + 0.5, easeOut);
	// lay the markets out left to right, dots in columns of four
	const DOT = 36,
		GAP = 26;
	const widths = U.map((u) => Math.max(118, Math.ceil(u.events / 4) * DOT));
	const total = widths.reduce((s, w) => s + w, 0) + GAP * (U.length - 1);
	let x = (1920 - total) / 2;
	const Y = 380;
	let k = 0;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					{P.events} drawdowns of 20% or more
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{U.map((u, ui) => {
					const x0 = x;
					x += widths[ui] + GAP;
					return (
						<g key={u.key}>
							{Array.from({ length: u.events }, (_, j) => {
								const on = prog(t, a + 0.2 + k++ * 0.035, a + 0.6 + k * 0.035, easeOut);
								const lit = u.drawdowns[j]?.fires ? fire : 0;
								const cols = Math.ceil(u.events / 4);
								const cx = x0 + (widths[ui] - cols * DOT) / 2 + Math.floor(j / 4) * DOT + DOT / 2,
									cy = Y + (j % 4) * DOT;
								return (
									<circle
										key={j}
										cx={cx}
										cy={cy}
										r={11 + 2 * lit}
										fill={lit > 0.5 ? C.rose : C.bg3}
										stroke={lit > 0 ? C.rose : C.inkGhost}
										strokeWidth={1.4}
										opacity={on}
										style={{ filter: lit > 0.5 ? 'drop-shadow(0 0 8px rgba(242,141,182,0.6))' : undefined }}
									/>
								);
							})}
							<text x={x0 + widths[ui] / 2} y={Y + 4 * DOT + 18} fill={C.inkDim} fontFamily={F.ui} fontSize={17} textAnchor="middle" opacity={prog(t, a + 0.3, a + 1)}>
								{SHORT[u.key] ?? u.label}
							</text>
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', top: 690, width: '100%', display: 'flex', justifyContent: 'center', gap: 90, alignItems: 'baseline' }}>
				<div style={{ display: 'grid', justifyItems: 'center', ...enter(t, T.seven - 0.3, 0.7, 10, 4) }}>
					<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 84, color: C.rose, lineHeight: 1 }}>{P.norm}</span>
					<span style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 8 }}>trend test fires (placebo p &lt; 0.1)</span>
				</div>
				<div style={{ display: 'grid', justifyItems: 'center', ...enter(t, T.chance - 0.3, 0.7, 10, 4), opacity: chance }}>
					<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 84, color: C.inkBright, lineHeight: 1 }}>{(P.events * 0.1).toFixed(1)}</span>
					<span style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 8 }}>expected by chance alone</span>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const OutOfSample: React.FC<{ t: number }> = ({ t }) => {
	const a = T.out - 0.3;
	const out = prog(t, T.so - 0.7, T.so, ease);
	if (t < a || out >= 1) return null;
	const dd = prog(t, T.out + 0.6, T.out + 1.6, easeOut);
	const vol = prog(t, T.month - 0.6, T.month + 0.5, easeOut);
	// a common axis for the change in AUC
	const AX0 = 760,
		AX1 = 1700;
	const ax = (v: number) => AX0 + ((v + 0.05) / 0.1) * (AX1 - AX0);
	const vx = (v: number) => AX0 + (v / 0.26) * (AX1 - AX0);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Out of sample · US indices, 2000–2026
				</Eyebrow>
			</div>
			{[0, 1].map((i) => (
				<div key={i} style={{ position: 'absolute', left: 160, top: 260 + i * 330, width: 1600, height: 270, ...panelStyle, opacity: i ? vol : dd }} />
			))}
			{/* drawdowns */}
			<div style={{ position: 'absolute', left: 210, top: 300, width: 500, opacity: dd }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 38, color: C.inkBright }}>Drawdowns</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 1.5, color: C.inkDim, marginTop: 10 }}>
					A fall of 5% within 20 days ({pct(O.dd.rate, 0)} of days). Base model: realised variance, VIX, correlation, eigenvalue share; AUC {num(O.dd.base, 3)}.
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={dd}>
					<line x1={ax(0)} x2={ax(0)} y1={320} y2={480} stroke={C.lineStrong} />
					{[-0.04, -0.02, 0.02, 0.04].map((v) => (
						<g key={v}>
							<line x1={ax(v)} x2={ax(v)} y1={330} y2={470} stroke={C.lineFaint} />
							<text x={ax(v)} y={500} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
								{v > 0 ? '+' : '−'}
								{Math.abs(v).toFixed(2)}
							</text>
						</g>
					))}
					<text x={ax(0)} y={500} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
						0
					</text>
					<line x1={ax(O.dd.ci[0])} x2={ax(O.dd.ci[0]) + (ax(O.dd.ci[1]) - ax(O.dd.ci[0])) * dd} y1={400} y2={400} stroke={C.teal} strokeWidth={3} strokeLinecap="round" />
					<circle cx={ax(O.dd.delta)} cy={400} r={9} fill={C.teal} />
					<text x={ax(O.dd.delta)} y={372} fill={C.teal} fontFamily={F.ui} fontSize={18} textAnchor="middle">
						+ norm: ΔAUC {num(O.dd.delta, 3)}
					</text>
					<text x={AX1} y={448} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="end">
						95% interval {num(O.dd.ci[0], 3)} to {num(O.dd.ci[1], 3)}
					</text>
				</g>
				{/* volatility */}
				<g opacity={vol}>
					<line x1={vx(0)} x2={vx(0)} y1={650} y2={810} stroke={C.lineStrong} />
					<rect x={vx(0)} y={684} width={(vx(O.vix) - vx(0)) * vol} height={26} rx={3} fill={C.gold} opacity={0.75} />
					<text x={vx(O.vix) + 14} y={704} fill={C.goldBright} fontFamily={F.ui} fontSize={18}>
						+ VIX: {pct(O.vix)} lower error
					</text>
					<rect x={vx(Math.min(0, O.vol))} y={744} width={Math.max(3, Math.abs(vx(O.vol) - vx(0)))} height={26} rx={2} fill={C.teal} />
					<text x={vx(0) + 18} y={764} fill={C.teal} fontFamily={F.ui} fontSize={18}>
						+ norm, on top of VIX: {pct(O.vol, 2)} (Diebold–Mariano <tspan fontStyle="italic">p</tspan> = {num(O.volP)})
					</text>
				</g>
			</svg>
			<div style={{ position: 'absolute', left: 210, top: 630, width: 500, opacity: vol }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 38, color: C.inkBright }}>Volatility</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 1.5, color: C.inkDim, marginTop: 10 }}>
					Next month’s variance of the S&amp;P 500. Base: the HAR model of {REF.corsi2009}; out-of-sample gain in mean squared error.
				</div>
			</div>
		</AbsoluteFill>
	);
};
