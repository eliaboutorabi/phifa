/**
 * "Inside the zone, a region's failure rate follows its score: the empty regions are the zone's low
 * end, the risky ones its high end. And the fraud region is the high end of a linear score in
 * accruals, soft assets and size."
 *
 * ZoneScatter: the 82 danger-zone balls, failure rate against mean score (the paper's Figure 9a).
 * FraudAtlas: the AAER map coloured by misstatement rate, beside the same map coloured by the
 * centre's percentile of accruals, soft assets and size (the paper's Figure 5).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F, ramp } from '../../theme';
import { prog, ease, easeOut, enter, clamp } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { CanvasLayer, rgba } from '../../components/CanvasLayer';
import { REF } from '../../refs';
import { T } from './timeline';
import { D } from './data';

const ZB = D.zoneBalls;
const X0 = 200,
	X1 = 1120,
	Y0 = 260,
	Y1 = 840;
const SMIN = 0.05,
	SMAX = 0.55,
	RMAX = 0.65;
const x = (v: number) => X0 + ((v - SMIN) / (SMAX - SMIN)) * (X1 - X0);
const y = (v: number) => Y1 - (v / RMAX) * (Y1 - Y0);

export const ZoneScatter: React.FC<{ t: number }> = ({ t }) => {
	const a = T.inside - 0.5;
	const out = prog(t, T.fraudRegion - 0.7, T.fraudRegion - 0.1, ease);
	if (t < a || out >= 1) return null;
	const on = prog(t, a, a + 1.4, easeOut);
	const emp = prog(t, T.empty - 0.3, T.empty + 0.5);
	const risky = prog(t, T.risky - 0.3, T.risky + 0.5);
	const order = ZB.size.map((s, k) => k).sort((p, q) => ZB.size[q] - ZB.size[p]);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Inside the danger zone · risk follows the score
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: prog(t, a, a + 0.6) }}>
				{[0, 0.2, 0.4, 0.6].map((v) => (
					<g key={v}>
						<line x1={X0} x2={X1} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.line : C.lineFaint} />
						<text x={X0 - 14} y={y(v) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="end">
							{Math.round(100 * v)}%
						</text>
					</g>
				))}
				{[0.1, 0.2, 0.3, 0.4, 0.5].map((v) => (
					<text key={v} x={x(v)} y={Y1 + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						{v.toFixed(1)}
					</text>
				))}
				<text x={X0} y={Y0 - 26} fill={C.inkDim} fontFamily={F.ui} fontSize={17}>
					Failure rate of the ball
				</text>
				<text x={X1} y={Y1 + 62} fill={C.inkDim} fontFamily={F.ui} fontSize={17} textAnchor="end">
					Mean linear score of its firms (predicted probability of failure)
				</text>
				{order.map((k, i) => {
					const r = ZB.rate[k];
					const u = clamp(on * 1.6 - (i / order.length) * 0.6);
					const isE = r === 0,
						isR = r >= 1 / 3 - 1e-9;
					const hl = isE ? emp : isR ? risky : 0;
					const col = isE && emp > 0 ? C.teal : isR && risky > 0 ? C.rose : ramp(r / 0.3);
					const dim = (emp > 0 && !isE && risky === 0) || (risky > 0 && !isR) ? 0.45 : 1;
					return (
						<circle
							key={k}
							cx={x(ZB.score[k])}
							cy={y(r)}
							r={(2 + Math.sqrt(ZB.size[k]) * 1.7) * u}
							fill={col}
							fillOpacity={0.55 * dim + 0.25 * hl}
							stroke={col}
							strokeOpacity={0.9 * dim}
							strokeWidth={1.2}
						/>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: 1250, top: 300, width: 520 }}>
				<div style={{ ...enter(t, a + 0.4, 0.8, 10, 4) }}>
					<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>The zone’s {D.tw.zoneStats.n_zone_balls} balls</div>
					<div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 16 }}>
						<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 76, color: C.goldBright, lineHeight: 1 }}>ρ = {ZB.rho.toFixed(2)}</span>
					</div>
					<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10, lineHeight: 1.5 }}>Spearman correlation between a ball’s failure rate and its mean score</div>
				</div>
				<div style={{ fontFamily: F.body, fontSize: 25, lineHeight: 1.5, color: C.ink, marginTop: 44 }}>
					<div style={{ ...enter(t, T.empty - 0.3, 0.7, 8, 3) }}>
						The <span style={{ color: C.teal }}>empty</span> balls sit at the zone’s low end,
					</div>
					<div style={{ ...enter(t, T.risky - 0.3, 0.7, 8, 3) }}>
						the <span style={{ color: C.rose }}>riskiest</span> at its high end.
					</div>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 14, color: C.inkFaint, marginTop: 40, opacity: on }}>circle area: firms in the ball · ε = 0.15</div>
			</div>
		</AbsoluteFill>
	);
};

const FM = D.fraudMap;
const FMAX = Math.max(...FM.size);
const LO = [43, 58, 99],
	HI = [244, 215, 156];
const pctCol = (u: number, a: number) => {
	const c = LO.map((v, k) => Math.round(v + (HI[k] - v) * Math.pow(u, 1.4)));
	return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
};

export const FraudAtlas: React.FC<{ t: number }> = ({ t }) => {
	const a = T.fraudRegion - 0.5;
	const out = prog(t, T.proof - 0.7, T.proof - 0.1, ease);
	if (t < a || out >= 1) return null;
	const on = prog(t, a, a + 1.2, easeOut);
	const small = (i: number) => prog(t, T.accruals2 - 0.6 + 0.35 * i, T.accruals2 + 0.3 + 0.35 * i, easeOut);
	const maps = [
		{ key: 'rate', label: 'Misstatement rate', x: 160, y: 300, u: 560, vals: FM.rate.map((r) => r / FM.rateMax), on, edges: true, col: (v: number, al: number) => rgba(ramp(v), al) },
		{ key: 'acc', label: 'Accruals', x: 870, y: 300, u: 280, vals: FM.accruals, on: small(0), edges: false, col: pctCol },
		{ key: 'soft', label: 'Soft assets', x: 1190, y: 300, u: 280, vals: FM.soft, on: small(1), edges: false, col: pctCol },
		{ key: 'size', label: 'Size', x: 1510, y: 300, u: 280, vals: FM.size_pct, on: small(2), edges: false, col: pctCol }
	];
	const s = D.tests.find((r) => r.map === 'Fraud')!;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Study 2 · the fraud region
				</Eyebrow>
			</div>
			<CanvasLayer
				draw={(ctx) => {
					for (const m of maps) {
						if (m.on <= 0.01) continue;
						const fx = (v: number) => m.x + v * m.u,
							fy = (v: number) => m.y + v * m.u;
						if (m.edges) {
							ctx.lineWidth = 0.5;
							ctx.strokeStyle = rgba(C.gold, 0.045 * m.on);
							ctx.beginPath();
							for (const [p, q] of FM.links) {
								ctx.moveTo(fx(FM.xy[p][0]), fy(FM.xy[p][1]));
								ctx.lineTo(fx(FM.xy[q][0]), fy(FM.xy[q][1]));
							}
							ctx.stroke();
						}
						const order = m.vals.map((v, k) => k).sort((p, q) => m.vals[p] - m.vals[q]);
						const sc = m.u / 560;
						for (const k of order) {
							ctx.fillStyle = m.col(m.vals[k], 0.92 * m.on);
							ctx.beginPath();
							ctx.arc(fx(FM.xy[k][0]), fy(FM.xy[k][1]), (2 + 10 * Math.sqrt(FM.size[k] / FMAX)) * Math.max(0.55, sc), 0, Math.PI * 2);
							ctx.fill();
						}
					}
				}}
			/>
			{maps.map((m) => (
				<div key={m.key} style={{ position: 'absolute', left: m.x, top: m.y - 40, fontFamily: F.ui, fontSize: m.edges ? 17 : 16, color: m.edges ? C.ink : C.inkDim, opacity: m.on }}>
					{m.label}
					{!m.edges && <span style={{ color: C.inkFaint }}> · percentile</span>}
				</div>
			))}
			<div style={{ position: 'absolute', left: 870, top: 640, display: 'flex', alignItems: 'center', gap: 12, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: small(0) }}>
				<span>0</span>
				<span style={{ width: 160, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${pctCol(0, 1)}, ${pctCol(0.5, 1)}, ${pctCol(1, 1)})` }} />
				<span>100th percentile of the ball’s centre</span>
			</div>
			<div style={{ position: 'absolute', left: 870, top: 700, width: 900, fontFamily: F.body, fontSize: 26, lineHeight: 1.5, color: C.ink, ...enter(t, T.accruals2 + 0.6, 0.8, 8, 3) }}>
				Where misstatement is common, all three are high: the high end of a linear score in them.
			</div>
			<div style={{ position: 'absolute', left: 870, top: 800, fontFamily: F.ui, fontSize: 17, color: C.inkDim, ...enter(t, T.accruals2 + 1.2, 0.8, 8, 3) }}>
				Moran’s I {s.obs.toFixed(2)} · under the linear-score null {s.scoreNull.mean.toFixed(2)} on average (p = {s.scoreNull.p.toFixed(2)})
			</div>
			<div style={{ position: 'absolute', left: 160, top: 886, display: 'flex', alignItems: 'center', gap: 12, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: on }}>
				<span>0</span>
				<span style={{ width: 160, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${C.ramp.join(', ')})` }} />
				<span>{(100 * FM.rateMax).toFixed(1)}% of firm-years in an AAER</span>
			</div>
			<Cite size={15} style={{ position: 'absolute', left: 870, top: 860, ...enter(t, T.accruals2 + 1.4, 0.8, 6, 3) }}>
				the accrual signals of {REF.dechow2011}
			</Cite>
		</AbsoluteFill>
	);
};
