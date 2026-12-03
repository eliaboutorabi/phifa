/**
 * "In none of the ten markets is the norm above its twins significantly more often than a truly
 * elliptical cloud would be. Where it departs, it has fewer loops, not more."
 *
 * For each universe, how much more often the norm lies above the 95th (more loops) or below the 5th
 * percentile (fewer loops) of its elliptical twins than a truly elliptical window does (parametric
 * bootstrap, 400 windows), with 95% intervals: results/markets_twin_calibration.json, Table 4.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow } from '../../components/ui';
import { T } from './timeline';
import { D } from './chart';

const U = D.universes;
const R0 = 300,
	RH = 50;
const LO = -0.08,
	HI = 0.12;
const cols = [
	{ key: 'above', title: 'More loops than an elliptical cloud', x0: 700, x1: 1160 },
	{ key: 'below', title: 'Fewer loops than an elliptical cloud', x0: 1300, x1: 1760 }
] as const;

export const Panel: React.FC<{ t: number }> = ({ t }) => {
	const a = T.across - 0.3;
	const out = prog(t, T.third - 0.7, T.third, ease);
	if (t < a || out >= 1) return null;
	const rows = (i: number) => prog(t, a + 0.1 + 0.07 * i, a + 0.6 + 0.07 * i, easeOut);
	const on = { above: prog(t, T.across + 0.6, T.across + 1.8, easeOut), below: prog(t, T.departs - 0.2, T.departs + 0.9, easeOut) };
	const lit = prog(t, T.fewer - 0.3, T.fewer + 0.5, easeOut);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Ten markets · against a truly elliptical window
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{U.map((u, i) => (
					<g key={u.key} opacity={rows(i)}>
						<text x={620} y={R0 + i * RH + 6} fill={C.ink} fontFamily={F.ui} fontSize={18} textAnchor="end">
							{u.label}
						</text>
						<line x1={180} x2={1760} y1={R0 + i * RH + RH / 2} y2={R0 + i * RH + RH / 2} stroke={C.lineFaint} opacity={i < U.length - 1 ? 0.6 : 0} />
					</g>
				))}
				{cols.map((c) => {
					const x = (v: number) => c.x0 + ((v - LO) / (HI - LO)) * (c.x1 - c.x0);
					const u = on[c.key];
					return (
						<g key={c.key} opacity={prog(t, a + 0.3, a + 1)}>
							<text x={(c.x0 + c.x1) / 2} y={R0 - 56} fill={c.key === 'above' ? C.rose : C.teal} fontFamily={F.ui} fontSize={17} textAnchor="middle">
								{c.title}
							</text>
							<line x1={x(0)} x2={x(0)} y1={R0 - 30} y2={R0 + U.length * RH - 20} stroke={C.lineStrong} />
							{[-0.05, 0.05, 0.1].map((v) => (
								<g key={v}>
									<line x1={x(v)} x2={x(v)} y1={R0 - 30} y2={R0 + U.length * RH - 20} stroke={C.lineFaint} />
									<text x={x(v)} y={R0 + U.length * RH + 4} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
										{v > 0 ? '+' : '−'}
										{Math.abs(Math.round(v * 100))}
									</text>
								</g>
							))}
							<text x={x(0)} y={R0 + U.length * RH + 4} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
								0
							</text>
							{U.map((r, i) => {
								const v = c.key === 'above' ? r.exAbove : r.exBelow;
								const ci = c.key === 'above' ? r.exAboveCi : r.exBelowCi;
								const departs = c.key === 'above' ? r.departsAbove : r.departsBelow;
								const yy = R0 + i * RH;
								const col = c.key === 'above' ? C.rose : C.teal;
								const hl = departs ? lit : 0;
								const k = prog(u, i / U.length / 1.6, i / U.length / 1.6 + 0.4);
								return (
									<g key={r.key} opacity={k * (departs ? 0.55 + 0.45 * hl : c.key === 'below' ? 1 - 0.45 * lit : 1)}>
										<line x1={x(ci[0])} x2={x(ci[1])} y1={yy} y2={yy} stroke={col} strokeWidth={2 + hl} strokeOpacity={0.75} strokeLinecap="round" />
										<circle cx={x(v)} cy={yy} r={6 + 1.5 * hl} fill={departs && hl > 0.5 ? col : C.bg2} stroke={col} strokeWidth={2} />
									</g>
								);
							})}
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: 700, top: R0 + U.length * RH + 30, width: 1060, fontFamily: F.ui, fontSize: 15, color: C.inkFaint, textAlign: 'center', opacity: prog(t, a + 0.3, a + 1) }}>
				Excess share of windows beyond the twins’ 5th or 95th percentile, in percentage points, over windows that are truly
				elliptical (400 per market); lines: 95% intervals
			</div>
		</AbsoluteFill>
	);
};
