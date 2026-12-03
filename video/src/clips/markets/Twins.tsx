/**
 * "Second, the twins. Against Gaussian twins, the norm is too often too small: below their fifth
 * percentile in eight per cent of windows, not five. The cause is the tails. Returns have more
 * extreme days than a Gaussian cloud, and a dense core with a few far points has fewer loops of
 * middling size. Elliptical twins keep the tails, and the excess is gone."
 *
 * Left: the share of windows below the 5th and above the 95th percentile of their twins (main
 * universe, 100 twins for every fifth window, block-bootstrap 95% intervals; Table 3). Right: a
 * Gaussian and a Student-t cloud with the same covariance and their H1 bars.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, pct } from './chart';

const TW = D.twins;
const NOM = D.nominal;
const TD = D.tailsDemo;

// the bar chart
const X0 = 210,
	X1 = 900,
	Y0 = 300,
	Y1 = 760,
	VMAX = 0.12;
const yv = (v: number) => Y1 - (v / VMAX) * (Y1 - Y0);

const Cloud: React.FC<{ pts: number[][]; bars: number[][]; x: number; y: number; label: string; color: string; on: number }> = ({ pts, bars, x, y, label, color, on }) => {
	const S = 36;
	const sorted = [...bars].sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
	const BW = 200;
	return (
		<g opacity={on}>
			<text x={x} y={y - 150} fill={C.inkDim} fontFamily={F.ui} fontSize={17} textAnchor="middle">
				{label}
			</text>
			{pts.map((p, i) => (
				<circle key={i} cx={x + Math.max(-150, Math.min(150, p[0] * S))} cy={y - Math.max(-130, Math.min(130, p[1] * S))} r={3.4} fill={color} opacity={0.9} />
			))}
			{/* its H1 bars, longest first, on a common scale */}
			{sorted.map(([b, d], i) => (
				<line key={`b${i}`} x1={x - BW / 2} x2={x - BW / 2 + ((d - b) / 0.35) * BW} y1={y + 170 + i * 7} y2={y + 170 + i * 7} stroke={C.rose} strokeWidth={3.2} strokeLinecap="round" opacity={0.85} />
			))}
		</g>
	);
};

export const Twins: React.FC<{ t: number }> = ({ t }) => {
	const a = T.second - 0.3;
	const out = prog(t, T.across - 0.7, T.across, ease);
	if (t < a || out >= 1) return null;
	const axes = prog(t, a, a + 0.7);
	const gauss = prog(t, T.against - 0.1, T.against + 1.0, easeOut);
	const eight = prog(t, T.eight - 0.3, T.eight + 0.4, easeOut);
	const nominal = prog(t, T.notFive - 0.5, T.notFive + 0.3, easeOut);
	const tails = prog(t, T.cause - 0.3, T.cause + 0.6, easeOut);
	const demo = prog(t, T.returns - 0.2, T.returns + 0.8, easeOut);
	const ellip = prog(t, T.elliptical - 0.1, T.elliptical + 1.0, easeOut);
	const groups = [
		{ key: 'gauss', label: 'Gaussian twins', on: gauss, x: 380 },
		{ key: 'ellip', label: 'Elliptical twins', on: ellip, x: 730 }
	] as const;
	const BW = 70;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Second · against its twins
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={axes}>
					{[0, 0.04, 0.08, 0.12].map((v) => (
						<g key={v}>
							<line x1={X0} x2={X1} y1={yv(v)} y2={yv(v)} stroke={v === 0 ? C.line : C.lineFaint} />
							<text x={X0 - 12} y={yv(v) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="end">
								{Math.round(v * 100)}%
							</text>
						</g>
					))}
					<text x={X0} y={Y0 - 40} fill={C.inkDim} fontFamily={F.ui} fontSize={17}>
						Share of windows, US indices
					</text>
				</g>
				{/* chance: 5 of 101 ranks at each end */}
				<g opacity={nominal}>
					<line x1={X0} x2={X1} y1={yv(NOM)} y2={yv(NOM)} stroke={C.goldBright} strokeDasharray="5 5" strokeWidth={1.4} />
					<text x={X1 + 10} y={yv(NOM) + 5} fill={C.goldBright} fontFamily={F.ui} fontSize={15}>
						chance, {pct(NOM, 2)}
					</text>
				</g>
				{groups.map((g) => {
					const r = TW[g.key];
					const bars = [
						{ v: r.below, ci: r.below_ci, col: C.teal, name: 'below 5th' },
						{ v: r.above, ci: r.above_ci, col: C.rose, name: 'above 95th' }
					];
					return (
						<g key={g.key} opacity={axes}>
							{bars.map((b, j) => {
								const xb = g.x - BW - 6 + j * (BW + 12);
								const h = (Y1 - yv(b.v)) * g.on;
								const hl = g.key === 'gauss' && j === 0 ? eight : 0;
								return (
									<g key={j}>
										<rect x={xb} y={Y1 - h} width={BW} height={h} rx={3} fill={b.col} opacity={0.32 + 0.5 * hl + (g.key === 'ellip' ? 0.3 : 0)} />
										<line x1={xb + BW / 2} x2={xb + BW / 2} y1={yv(b.ci[0])} y2={yv(b.ci[1])} stroke={C.inkBright} strokeWidth={1.3} opacity={g.on} />
										<text x={xb + BW / 2} y={yv(b.ci[1]) - 12} fill={j === 0 ? C.teal : C.rose} fontFamily={F.elegant} fontWeight={600} fontSize={30} textAnchor="middle" opacity={g.on} stroke={C.bg1} strokeWidth={7} paintOrder="stroke">
											{pct(b.v)}
										</text>
										<text x={xb + BW / 2} y={Y1 + 24} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle" opacity={g.on}>
											{b.name}
										</text>
									</g>
								);
							})}
							<text x={g.x} y={Y1 + 56} fill={C.ink} fontFamily={F.ui} fontSize={18} textAnchor="middle" opacity={Math.max(0.35, g.on)}>
								{g.label}
							</text>
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: X0, top: 880, fontFamily: F.ui, fontSize: 15, color: C.inkFaint, opacity: axes }}>
				100 twins for every fifth window, 1992–2026; whiskers: block-bootstrap 95% intervals
			</div>
			{/* the tails */}
			<div style={{ position: 'absolute', left: 1060, top: 250, width: 720, height: 650, ...panelStyle, opacity: tails }} />
			<div style={{ position: 'absolute', left: 1100, top: 280, width: 640, opacity: tails }}>
				<Eyebrow size={14}>The cause: heavy tails</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<Cloud pts={TD.gauss} bars={TD.gaussBars} x={1250} y={490} label="Gaussian" color={C.cloudPoint} on={demo} />
				<Cloud pts={TD.t} bars={TD.tBars} x={1590} y={490} label="Student t, 4 df" color={C.cloudPoint} on={demo} />
				<text x={1100} y={672} fill={C.rose} fontFamily={F.ui} fontSize={14} opacity={demo}>
					H₁ bars
				</text>
			</svg>
			<div style={{ position: 'absolute', left: 1100, top: 790, width: 640, fontFamily: F.ui, fontSize: 16, lineHeight: 1.5, color: C.inkDim, ...enter(t, T.middling - 0.4, 0.8, 8, 4) }}>
				Same covariance, 50 points in the plane (a typical draw). With heavy tails, a dense core and a few far points: shorter
				bars. In ℝ⁴ at correlation 0.5, Student-<span style={{ fontStyle: 'italic' }}>t</span> clouds with 4 df have {Math.round(100 * TD.phiRatio['4.0'])}% of the
				Gaussian norm.
			</div>
		</AbsoluteFill>
	);
};
