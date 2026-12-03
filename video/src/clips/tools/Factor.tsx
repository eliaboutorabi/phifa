/**
 * "For Gaussian returns, and for heavy-tailed elliptical ones, the expected norm is the total
 * variance times a factor set only by the correlations and the tails." Propositions 2 and 3, with
 * the factor φ₅₀(ρ) for Gaussian and Student-t clouds from results/gaussian_phi.json.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Cite, panelStyle } from '../../components/ui';
import { TeX } from '../../components/TeX';
import data from '../../data/tools.json';
import { T } from './timeline';

const G = data.phi.gauss as [number, number, number, number][];
const TT = data.phi.t as [number, number, number, number][];
// chart geometry
const CX0 = 1120,
	CX1 = 1720,
	CY0 = 330,
	CY1 = 760;
const RX = (r: number) => CX0 + ((r + 0.2) / 1.2) * (CX1 - CX0);
const RY = (v: number) => CY1 - (v / 0.08) * (CY1 - CY0);

export const Factor: React.FC<{ t: number }> = ({ t }) => {
	const a = T.gaussian - 0.4;
	const out = prog(t, T.second - 0.6, T.second, ease);
	if (t < a || out >= 1) return null;
	const draw = prog(t, T.gaussian, T.gaussian + 1.6, easeOut);
	const tails = prog(t, T.elliptical - 0.1, T.elliptical + 0.7, easeOut);
	const band = G.map(([r, , lo]) => `${RX(r)},${RY(lo)}`)
		.concat(G.slice().reverse().map(([r, , , hi]) => `${RX(r)},${RY(hi)}`))
		.join(' ');
	const n = Math.max(2, Math.round(G.length * draw));
	const line = G.slice(0, n)
		.map(([r, m], i) => `${i ? 'L' : 'M'} ${RX(r)} ${RY(m)}`)
		.join(' ');
	const tline = (k: 1 | 2) => TT.map((row, i) => `${i ? 'L' : 'M'} ${RX(row[0])} ${RY(row[k])}`).join(' ');
	return (
		<AbsoluteFill style={{ opacity: prog(t, a, a + 0.6) * (1 - out), filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Gaussian and elliptical twins
				</Eyebrow>
			</div>
			{/* the factorisation, with what each factor holds */}
			<div style={{ position: 'absolute', left: 150, top: 400, display: 'flex', alignItems: 'flex-start', gap: 18, ...enter(t, T.expected - 0.2, 0.8, 14, 6) }}>
				<TeX tex={String.raw`\mathbb{E}\,\|\lambda\|_1 \;=`} size={62} />
				<Term tex={String.raw`\operatorname{tr}\Sigma`} label="total variance" color={C.teal} on={prog(t, T.variance - 0.1, T.variance + 0.5, easeOut)} />
				<TeX tex={String.raw`\cdot`} size={62} />
				<Term tex={String.raw`\varphi_n(\ell,\,F)`} label="correlations ℓ and tails F" color={C.rose} on={prog(t, T.factor - 0.1, T.factor + 0.5, easeOut)} />
			</div>
			<div style={{ position: 'absolute', left: 150, top: 640, width: 760, fontFamily: F.body, fontStyle: 'italic', fontSize: 27, lineHeight: 1.45, color: C.inkDim, ...enter(t, T.tails - 0.6, 0.9, 10, 4) }}>
				Volatility raises the norm; correlation and heavy tails lower it. To first order, the norm is an index of volatility, correlation and tails.
			</div>
			<Cite size={15} style={{ position: 'absolute', left: 150, top: 790, ...enter(t, T.tails - 0.3, 0.8, 8, 4) }}>
				Propositions 2 and 3 of this paper
			</Cite>
			{/* the factor φ50(ρ) */}
			<div style={{ position: 'absolute', left: CX0 - 90, top: CY0 - 90, width: CX1 - CX0 + 150, height: CY1 - CY0 + 200, ...panelStyle, ...enter(t, T.gaussian - 0.2, 0.8, 14, 6) }} />
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', ...enter(t, T.gaussian, 0.8, 14, 6) }}>
				<text x={CX0 - 50} y={CY0 - 44} fill={C.ink} fontFamily={F.ui} fontSize={19} fontWeight={600}>
					The factor φ₅₀ for 50 points in ℝ⁴
				</text>
				{[0, 0.02, 0.04, 0.06, 0.08].map((v) => (
					<g key={v}>
						<line x1={CX0} x2={CX1} y1={RY(v)} y2={RY(v)} stroke={C.lineFaint} />
						<text x={CX0 - 12} y={RY(v) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="end">
							{v.toFixed(2)}
						</text>
					</g>
				))}
				{[-0.2, 0, 0.2, 0.4, 0.6, 0.8, 1].map((r) => (
					<text key={r} x={RX(r)} y={CY1 + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						{r < 0 ? `−${Math.abs(r).toFixed(1)}` : r.toFixed(1)}
					</text>
				))}
				<text x={CX1} y={CY1 + 58} fill={C.inkFaint} fontFamily={F.ui} fontSize={16} textAnchor="end">
					correlation ρ
				</text>
				<polygon points={band} fill="rgba(244, 215, 156, 0.07)" stroke="rgba(244, 215, 156, 0.35)" strokeWidth={1} strokeDasharray="2 4" opacity={draw} />
				<path d={line} fill="none" stroke={C.goldBright} strokeWidth={2.6} />
				<g opacity={tails}>
					<path d={tline(2)} fill="none" stroke={C.teal} strokeWidth={1.8} strokeDasharray="5 5" />
					<path d={tline(1)} fill="none" stroke={C.rose} strokeWidth={1.8} strokeDasharray="5 5" />
					{TT.map((row) => (
						<g key={row[0]}>
							<circle cx={RX(row[0])} cy={RY(row[2])} r={5} fill={C.teal} />
							<circle cx={RX(row[0])} cy={RY(row[1])} r={5} fill={C.rose} />
						</g>
					))}
				</g>
				{/* legend under the plot */}
				<g transform={`translate(${CX0}, ${CY1 + 96})`} fontFamily={F.ui} fontSize={16}>
					<line x1={0} x2={26} y1={-5} y2={-5} stroke={C.goldBright} strokeWidth={2.6} />
					<text x={34} y={0} fill={C.inkDim}>
						Gaussian (5–95% of draws)
					</text>
					<g opacity={tails}>
						<circle cx={262} cy={-5} r={5} fill={C.teal} />
						<text x={274} y={0} fill={C.inkDim}>
							Student t, 6 df
						</text>
						<circle cx={412} cy={-5} r={5} fill={C.rose} />
						<text x={424} y={0} fill={C.inkDim}>
							4 df
						</text>
					</g>
				</g>
			</svg>
		</AbsoluteFill>
	);
};

const Term: React.FC<{ tex: string; label: string; color: string; on: number }> = ({ tex, label, color, on }) => (
	<div style={{ display: 'grid', justifyItems: 'center', gap: 10 }}>
		<div style={{ borderBottom: `2px solid ${color}`, paddingBottom: 6, borderColor: on > 0 ? color : 'transparent', opacity: 1 }}>
			<TeX tex={tex} size={62} color={on > 0.5 ? color : C.inkBright} />
		</div>
		<div style={{ fontFamily: F.ui, fontSize: 19, letterSpacing: '0.04em', color, opacity: on, transform: `translateY(${(1 - on) * 8}px)`, whiteSpace: 'nowrap' }}>
			{label}
		</div>
	</div>
);
