/**
 * "First, the norm follows its Gaussian expectation, a number set by the window's covariance alone.
 * That expectation explains forty-five per cent of the norm's day-to-day variation: almost as much
 * as it explains of a draw from the null itself."
 *
 * The norm and its Gaussian expectation, 20-day means, 1992–2026 (log scale), as in the paper's
 * Figure 3b; then the R² of Table 3: the expectation, its ceiling, and realised variance.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { TeX } from '../../components/TeX';
import { T } from './timeline';
import { D, yr, path, logScale, linear } from './chart';

const NX = D.norm.date.map(yr);
const L1 = D.norm.L1 as (number | null)[];
const GM = D.norm.gauss as (number | null)[];
const X0 = 150,
	X1 = 1180,
	Y0 = 270,
	Y1 = 740;
const x = linear(1992, 2027, X0, X1);
const y = logScale(5e-8, 5e-5, Y1, Y0);
const E = D.explained;

export const Expectation: React.FC<{ t: number }> = ({ t }) => {
	const a = T.first - 0.4;
	const out = prog(t, T.second - 0.7, T.second, ease);
	if (t < a || out >= 1) return null;
	const drawN = prog(t, T.first - 0.2, T.first + 2.4, easeInOut);
	const drawG = prog(t, T.gaussian - 0.1, T.gaussian + 2.4, easeInOut);
	const n = (u: number) => Math.round(u * NX.length);
	const bars = [
		{ label: 'Gaussian expectation', v: E.gauss, col: C.gold, at: T.fortyFive - 0.3, note: 'of the log norm’s daily variance' },
		{ label: 'Ceiling: one null draw on the same expectation', v: E.ceiling, col: C.inkDim, at: T.almost - 0.2, note: '' },
		{ label: 'Realised variance alone', v: E.rv, col: C.teal, at: T.almost + 1.2, note: '' }
	];
	const BX = 1290,
		BW = 470;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					First · the norm follows its expectation
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: prog(t, a, a + 0.6) }}>
				{[1995, 2000, 2005, 2010, 2015, 2020, 2025].map((v) => (
					<g key={v}>
						<line x1={x(v)} x2={x(v)} y1={Y1} y2={Y1 + 7} stroke={C.inkFaint} />
						<text x={x(v)} y={Y1 + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
							{v}
						</text>
					</g>
				))}
				{[1e-7, 1e-6, 1e-5].map((v) => (
					<g key={v}>
						<line x1={X0} x2={X1} y1={y(v)} y2={y(v)} stroke={C.lineFaint} />
						<text x={X0 - 12} y={y(v) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="end">
							10{v === 1e-7 ? '⁻⁷' : v === 1e-6 ? '⁻⁶' : '⁻⁵'}
						</text>
					</g>
				))}
				<line x1={X0} x2={X1} y1={Y1} y2={Y1} stroke={C.line} />
				<path d={path(NX.slice(0, n(drawN)).map(x), L1.slice(0, n(drawN)).map((v) => (v ? y(v) : NaN)))} fill="none" stroke={C.teal} strokeWidth={1.5} strokeOpacity={0.9} strokeLinejoin="round" />
				<path
					d={path(NX.slice(0, n(drawG)).map(x), GM.slice(0, n(drawG)).map((v) => (v ? y(v) : NaN)))}
					fill="none"
					stroke={C.goldBright}
					strokeWidth={1.8}
					strokeDasharray="6 4"
					strokeLinejoin="round"
				/>
			</svg>
			{/* legend under the plot */}
			<div style={{ position: 'absolute', left: X0, top: Y1 + 52, display: 'flex', gap: 34, fontFamily: F.ui, fontSize: 17, color: C.inkDim }}>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: prog(t, T.first, T.first + 0.6) }}>
					<span style={{ width: 28, height: 2, background: C.teal }} />H₁ landscape norm, 20-day mean
				</span>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: prog(t, T.gaussian, T.gaussian + 0.6) }}>
					<span style={{ width: 28, height: 0, borderTop: `2px dashed ${C.goldBright}` }} />its Gaussian expectation
				</span>
			</div>
			<div style={{ position: 'absolute', left: X0, top: Y1 + 96, display: 'flex', alignItems: 'baseline', gap: 18, ...enter(t, T.covariance - 0.3, 0.8, 10, 4) }}>
				<TeX tex={String.raw`\mathbb{E}\,\|\lambda\|_1=\operatorname{tr}\Sigma\cdot\varphi_{50}(\ell)`} size={30} />
				<span style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 22, color: C.inkDim }}>set by the window’s covariance alone (Proposition 2)</span>
			</div>
			{/* R² */}
			<div style={{ position: 'absolute', left: BX - 40, top: Y0 - 30, width: BW + 80, height: 420, ...panelStyle, opacity: prog(t, T.explains - 0.4, T.explains + 0.4) }} />
			<div style={{ position: 'absolute', left: BX, top: Y0, width: BW, ...enter(t, T.explains - 0.3, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>Share of the log norm’s variance</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkFaint, marginTop: 6 }}>{D.nWindows.toLocaleString('en-US')} daily windows, R²</div>
			</div>
			{bars.map((b, i) => {
				const on = prog(t, b.at, b.at + 0.9, easeOut);
				const top = Y0 + 80 + i * 96;
				return (
					<div key={b.label} style={{ position: 'absolute', left: BX, top, width: BW, opacity: prog(t, b.at - 0.2, b.at + 0.4) }}>
						<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
							<span style={{ fontFamily: F.ui, fontSize: 17, color: C.ink }}>{b.label}</span>
							<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: i === 0 ? C.goldBright : C.inkBright }}>{Math.round(100 * b.v * on)}%</span>
						</div>
						<div style={{ height: 8, borderRadius: 4, background: C.bg3, marginTop: 6 }}>
							<div style={{ width: `${100 * b.v * on}%`, height: 8, borderRadius: 4, background: b.col, opacity: i === 1 ? 0.55 : 0.9 }} />
						</div>
					</div>
				);
			})}
		</AbsoluteFill>
	);
};
