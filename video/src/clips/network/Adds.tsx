/**
 * "To the transaction's own features, it adds nothing. Average precision moves by a few thousandths
 * at most, and the intervals rule out any gain above a hundredth."
 *
 * The change in average precision from adding the topology block to two feature sets
 * (results/elliptic.json), with 95% intervals from a block bootstrap over the 15 test time steps.
 * Circles: random forest; diamonds: gradient boosting.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter, lerp } from '../../lib/anim';
import { Eyebrow } from '../../components/ui';
import { T } from './timeline';
import { D, signed } from './data';

const AX = 0.02;
const X0 = 780,
	XW = 760;
const x = (v: number) => X0 + ((v + AX) / (2 * AX)) * XW;
const TOP = 480,
	RY = 54,
	GAP = 180;
const yOf = (g: number, m: number) => TOP + g * GAP + m * RY;
const LAST = yOf(1, 1) + 50;

export const Diamond: React.FC<{ cx: number; cy: number; r: number; fill: string; opacity?: number }> = ({ cx, cy, r, fill, opacity }) => (
	<path d={`M ${cx} ${cy - r} L ${cx + r} ${cy} L ${cx} ${cy + r} L ${cx - r} ${cy} Z`} fill={fill} opacity={opacity} />
);

export const Adds: React.FC<{ t: number }> = ({ t }) => {
	const a = T.own - 0.4;
	const out = prog(t, T.alone - 0.7, T.alone - 0.1, ease);
	if (t < a || out >= 1) return null;
	const axis = prog(t, a + 0.2, a + 1.0, easeOut);
	const dots = (g: number) => prog(t, T.own + 0.6 + 0.6 * g, T.own + 1.4 + 0.6 * g, easeOut);
	const few = prog(t, T.few - 0.2, T.few + 0.6);
	const whisk = prog(t, T.intervals - 0.2, T.intervals + 0.9, easeOut);
	const ruled = prog(t, T.hundredth - 1.6, T.hundredth - 0.6);
	const ticks = [-0.02, -0.01, 0, 0.01, 0.02];
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					What topology adds
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', left: 260, top: 210, width: 1400, ...enter(t, a + 0.1, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.inkBright }}>Adding topology to the transaction’s own features</div>
				<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10 }}>
					change in average precision, test steps 35–49 · with all 165 features alone it is {D.allAP.rf.toFixed(2)} (forest) and {D.allAP.hgb.toFixed(2)} (boosting)
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{/* the gains the intervals rule out */}
				<g opacity={ruled}>
					<rect x={x(0.01)} y={TOP - 70} width={x(AX) - x(0.01)} height={LAST - TOP + 70} fill={C.roseSoft} />
					<line x1={x(0.01)} x2={x(0.01)} y1={TOP - 70} y2={LAST} stroke={C.rose} strokeOpacity={0.7} strokeDasharray="4 5" />
					<text x={x(0.015)} y={TOP - 40} fill={C.rose} fontFamily={F.ui} fontSize={16} textAnchor="middle">
						gains above 0.01
					</text>
					<text x={x(0.015)} y={TOP - 18} fill={C.rose} fontFamily={F.ui} fontSize={16} textAnchor="middle">
						ruled out
					</text>
				</g>
				{/* a few thousandths */}
				<g opacity={few * (1 - 0.5 * ruled)}>
					<rect x={x(-0.005)} y={TOP - 70} width={x(0.005) - x(-0.005)} height={LAST - TOP + 70} fill={C.goldSoft} />
					<text x={x(0)} y={TOP - 40} fill={C.goldBright} fontFamily={F.ui} fontSize={16} textAnchor="middle">
						a few thousandths
					</text>
				</g>
				<g opacity={axis}>
					{ticks.map((v) => (
						<g key={v}>
							<line x1={x(v)} x2={x(v)} y1={TOP - 70} y2={LAST} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={x(v)} y={LAST + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
								{v === 0 ? '0' : signed(v, 2)}
							</text>
						</g>
					))}
					<text x={x(0)} y={LAST + 58} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						change in average precision
					</text>
				</g>
				{D.adds.map((r, g) => (
					<g key={r.label} opacity={dots(g)}>
						<text x={260} y={yOf(g, 0) - 34} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
							{(g === 0 ? 'Local features + graph statistics' : 'All 165 features + graph statistics + neighbour means').toUpperCase()}
						</text>
						{(['rf', 'hgb'] as const).map((m, k) => {
							const d = r[m];
							const y = yOf(g, k);
							return (
								<g key={m}>
									<text x={260} y={y + 6} fill={C.ink} fontFamily={F.ui} fontSize={18}>
										{m === 'rf' ? 'random forest' : 'gradient boosting'}
									</text>
									<line x1={lerp(x(d.mean), x(d.lo), whisk)} x2={lerp(x(d.mean), x(d.hi), whisk)} y1={y} y2={y} stroke={C.blue} strokeWidth={2.2} opacity={0.8} />
									{[d.lo, d.hi].map((v) => (
										<line key={v} x1={x(v)} x2={x(v)} y1={y - 7} y2={y + 7} stroke={C.blue} strokeWidth={2} opacity={whisk * 0.8} />
									))}
									{m === 'rf' ? <circle cx={x(d.mean)} cy={y} r={8} fill={C.blue} /> : <Diamond cx={x(d.mean)} cy={y} r={10} fill={C.blue} />}
									<text x={1580} y={y + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
										{signed(d.mean)}
										<tspan fill={C.inkFaint} opacity={whisk}>
											{'  '}({signed(d.lo)} to {signed(d.hi)})
										</tspan>
									</text>
								</g>
							);
						})}
					</g>
				))}
			</svg>
			<div style={{ position: 'absolute', left: 260, top: LAST + 92, fontFamily: F.ui, fontSize: 15, color: C.inkFaint, opacity: whisk }}>
				95% intervals: block bootstrap over the 15 test time steps
			</div>
		</AbsoluteFill>
	);
};
