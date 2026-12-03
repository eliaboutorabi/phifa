/**
 * "Even the cycles point the other way. Illicit transactions sit near fewer cycles than licit ones
 * like them, though not on fewer."
 *
 * The descriptive cycle test (results/elliptic.json): the illicit share near a cycle and away from
 * one, then observed against expected illicit counts when labels are shuffled among transactions of
 * the same time step, degree and neighbourhood size (coarse and exact strata, 2,000 permutations).
 * Near a cycle: fewer than expected. On one: as many.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, fmt } from './data';

const CY = D.cycles;
const pfmt = (p: number) => (p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(2)}`);

// two sketches: a cycle within two payments, and a cycle through the transaction itself
type Sk = { n: [number, number][]; e: [number, number][]; cyc: number[] };
const NEAR: Sk = {
	n: [
		[50, 120],
		[140, 120],
		[220, 60],
		[220, 180]
	],
	e: [
		[0, 1],
		[1, 2],
		[1, 3],
		[3, 2]
	],
	cyc: [1, 2, 3]
};
const ON: Sk = {
	n: [
		[50, 120],
		[140, 60],
		[140, 180],
		[230, 120]
	],
	e: [
		[0, 1],
		[0, 2],
		[1, 3],
		[2, 3]
	],
	cyc: [0, 1, 2, 3]
};
const PW = 300,
	PH = 250;

const Sketch: React.FC<{ s: Sk; x: number; y: number; on: number; id: string }> = ({ s, x, y, on, id }) => (
	<g opacity={on}>
		<defs>
			<marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
				<path d="M 0 1 L 9 5 L 0 9 z" fill={C.gold} />
			</marker>
		</defs>
		{s.e.map(([p, q], k) => {
			const A = s.n[p],
				B = s.n[q];
			const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
			const r = q === 0 ? 14 : 10;
			const cyc = s.cyc.includes(p) && s.cyc.includes(q);
			return (
				<line
					key={k}
					x1={x + A[0]}
					y1={y + A[1]}
					x2={x + B[0] - ((B[0] - A[0]) / L) * r}
					y2={y + B[1] - ((B[1] - A[1]) / L) * r}
					stroke={cyc ? C.goldBright : C.gold}
					strokeWidth={cyc ? 2.6 : 1.6}
					strokeOpacity={cyc ? 1 : 0.6}
					markerEnd={`url(#${id})`}
				/>
			);
		})}
		{s.n.map(([nx, ny], i) => (
			<g key={i}>
				<circle cx={x + nx} cy={y + ny} r={i === 0 ? 10 : 7} fill={i === 0 ? C.goldBright : C.inkFaint} stroke={C.bg1} strokeWidth={2} />
				{i === 0 && <circle cx={x + nx} cy={y + ny} r={16} fill="none" stroke={C.goldBright} strokeWidth={1.4} />}
			</g>
		))}
	</g>
);

const X0 = 1200,
	XW = 380,
	LO = 0.75,
	HI = 1.1;
const xr = (v: number) => X0 + ((v - LO) / (HI - LO)) * XW;
const ROWS = [
	{ key: 'near_coarse', y: 610, label: 'coarse strata' },
	{ key: 'near_exact', y: 655, label: 'exact strata' },
	{ key: 'on_coarse', y: 760, label: 'coarse strata' },
	{ key: 'on_exact', y: 805, label: 'exact strata' }
] as const;

export const Cycles: React.FC<{ t: number }> = ({ t }) => {
	const a = T.cycles - 0.4;
	const out = prog(t, T.so - 0.5, T.so + 0.1, ease);
	if (t < a || out >= 1) return null;
	const near = prog(t, a + 0.3, a + 1.1, easeOut);
	const on = prog(t, a + 0.7, a + 1.5, easeOut);
	const rates = prog(t, T.cycles + 0.8, T.cycles + 1.8, easeOut);
	const plot = prog(t, T.near - 0.2, T.near + 0.7, easeOut);
	const hlNear = prog(t, T.fewer - 0.4, T.fewer + 0.4);
	const hlOn = prog(t, T.though - 0.2, T.though + 0.6);
	const rowOn = (k: string) => (k.startsWith('near') ? 0.45 + 0.55 * Math.max(hlNear * (1 - 0.4 * hlOn), 0) : 0.35 + 0.65 * hlOn);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Are illicit transactions near cycles?
				</Eyebrow>
			</div>
			{/* the two sketches */}
			{[
				[160, 'Near a cycle', 'one lies within two payments', CY.near_coarse.share_labelled_in_cycle, near],
				[500, 'On a cycle', 'the transaction is part of it', CY.on_coarse.share_labelled_in_cycle, on]
			].map(([x, h, s, share, u]) => (
				<div key={h as string} style={{ position: 'absolute', left: x as number, top: 250, width: PW, height: PH + 150, ...panelStyle, opacity: u as number, transform: `translateY(${(1 - (u as number)) * 14}px)` }}>
					<div style={{ position: 'absolute', left: 28, top: PH + 10, right: 24 }}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 32, color: C.inkBright }}>{h as string}</div>
						<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 4 }}>{s as string}</div>
						<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkFaint, marginTop: 10 }}>{Math.round(1000 * (share as number)) / 10}% of labelled transactions</div>
					</div>
				</div>
			))}
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<Sketch s={NEAR} x={160 + 20} y={250 + 10} on={near} id="cycNear" />
				<Sketch s={ON} x={500 + 20} y={250 + 10} on={on} id="cycOn" />
			</svg>
			<div style={{ position: 'absolute', left: 160, top: 690, width: 640, fontFamily: F.ui, fontSize: 14, color: C.inkFaint, lineHeight: 1.5, opacity: on }}>
				Cycles of the undirected graph: funds split and merge again. Ringed: the transaction. Sketches.
			</div>
			{/* the raw shares */}
			<div style={{ position: 'absolute', left: 940, top: 250, display: 'flex', gap: 70, opacity: rates }}>
				{[
					[CY.rates.near, 'illicit, near a cycle', C.rose],
					[CY.rates.far, 'illicit, with none nearby', C.inkBright]
				].map(([v, l, col]) => (
					<div key={l as string}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 70, lineHeight: 1, color: col as string }}>{((v as number) * 100).toFixed(1)}%</div>
						<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 10 }}>{l as string}</div>
					</div>
				))}
			</div>
			{/* against transactions like them */}
			<div style={{ position: 'absolute', left: 940, top: 430, width: 860, opacity: plot }}>
				<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>Illicit transactions: observed ÷ expected</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 6 }}>labels shuffled among transactions like them: same time step, degree and neighbourhood size</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: plot }}>
				{[0.8, 0.9, 1, 1.1].map((v) => (
					<g key={v}>
						<line x1={xr(v)} x2={xr(v)} y1={560} y2={830} stroke={v === 1 ? C.lineStrong : C.lineFaint} />
						<text x={xr(v)} y={856} fill={v === 1 ? C.inkDim : C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
							{v === 1 ? '1 · as expected' : v.toFixed(1)}
						</text>
					</g>
				))}
				{[
					[570, 'Near a cycle', 0.45 + 0.55 * hlNear],
					[725, 'On a cycle', 0.35 + 0.65 * hlOn]
				].map(([yy, l, o]) => (
					<text key={l as string} x={940} y={yy as number} fill={C.inkBright} fontFamily={F.ui} fontSize={17} opacity={o as number}>
						{l as string}
					</text>
				))}
				{ROWS.map((r) => {
					const c = CY[r.key];
					const ratio = c.ratio_obs_to_null;
					const col = c.p_low < 0.05 ? C.rose : C.teal;
					return (
						<g key={r.key} opacity={rowOn(r.key)}>
							<text x={960} y={r.y + 5} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
								{r.label}
							</text>
							<line x1={xr(1)} x2={xr(ratio)} y1={r.y} y2={r.y} stroke={col} strokeWidth={2} opacity={0.7} />
							<circle cx={xr(ratio)} cy={r.y} r={8} fill={col} />
							<text x={1610} y={r.y + 5} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
								{fmt(c.illicit_in_cyclic_obs)} vs {fmt(Math.round(c.illicit_in_cyclic_null_mean))}
								<tspan fill={C.inkFaint}> · {pfmt(c.p_low)}</tspan>
							</text>
						</g>
					);
				})}
			</svg>
		</AbsoluteFill>
	);
};
