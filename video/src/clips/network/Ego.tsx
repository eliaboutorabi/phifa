/**
 * "A Bitcoin transaction can only spend what earlier transactions produced, so money never flows back
 * to where it came from. Here, a cycle is a place where funds split, and later merge again. For each
 * transaction, we take its neighbourhood, two payments deep, and compute its persistent homology,
 * with each edge as long as the two transactions it joins are different. Then we measure what that
 * adds."
 *
 * A real neighbourhood: an illicit transaction of test step 41 and everything within two payments
 * (static/data/elliptic_egos.json). Payments flow along the arrows; the two split-and-merge cycles
 * light up; then the edges return in order of their length in feature space while the barcode
 * builds: every H0 bar dies at the length of a tree edge, and each cycle opens an H1 bar that no
 * triangle ever closes.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter, lerp, clamp } from '../../lib/anim';
import { Eyebrow } from '../../components/ui';
import { T } from './timeline';
import { D } from './data';

const E = D.ego;
const GX = 230,
	GY = 250,
	GU = 640;
const P = E.xy.map(([x, y]) => [GX + x * GU, GY + y * GU] as const);
const CYC = new Set<number>();
E.cycles.forEach((c) => {
	for (let i = 0; i < c.length; i++) {
		const a = c[i],
			b = c[(i + 1) % c.length];
		const k = E.edges.findIndex(([p, q]) => (p === a && q === b) || (p === b && q === a));
		if (k >= 0) CYC.add(k);
	}
});
const RANK = new Map(E.order.map((k, i) => [k, i]));
const DEATH = new Set(E.deaths);
const LEN = E.edges.map((e) => e[2]);
// the barcode, on a log axis of feature distance
const LO = 0.5,
	HI = 140;
const BX0 = 1080,
	BW = 680,
	BY0 = 320;
const bx = (v: number) => BX0 + ((Math.log(Math.max(v, LO)) - Math.log(LO)) / (Math.log(HI) - Math.log(LO))) * BW;
const H0 = [...E.deaths].sort((a, b) => LEN[a] - LEN[b]);
const ROWH = 13;

const colOf = (c: number) => (c === 1 ? C.rose : c === 0 ? C.teal : C.inkFaint);

export const Ego: React.FC<{ t: number }> = ({ t }) => {
	const a = T.spend - 0.4;
	const out = prog(t, T.own - 0.7, T.own - 0.1, ease);
	if (t < a || out >= 1) return null;
	const nodesOn = (h: number) => prog(t, a + 0.2 + 0.35 * h, a + 1.0 + 0.35 * h, easeOut);
	const edgesOn = prog(t, a + 0.8, a + 2.2);
	const flow = prog(t, T.never - 1.2, T.never - 0.4) * (1 - prog(t, T.each - 0.6, T.each));
	const cyc = prog(t, T.split - 0.2, T.split + 0.8) * (1 - prog(t, T.homology - 0.8, T.homology));
	const deep = prog(t, T.deep - 0.4, T.deep + 0.4) * (1 - prog(t, T.homology - 0.4, T.homology + 0.2));
	// the filtration: a sweep of the scale from LO to HI, on the log axis
	const sweepU = prog(t, T.homology - 0.2, T.long + 3.0, easeInOut);
	const filt = prog(t, T.homology - 0.6, T.homology);
	const eps = Math.exp(lerp(Math.log(LO), Math.log(HI), sweepU));
	const bars = prog(t, T.homology - 0.4, T.homology + 0.4);
	const chips = prog(t, T.measure - 0.3, T.measure + 0.6, easeOut);
	const time = t;

	const edgeAlpha = (k: number) => {
		if (filt <= 0) return edgesOn * (CYC.has(k) ? lerp(0.55, 1, cyc) : 0.55 * (1 - 0.6 * cyc));
		const shown = LEN[k] <= eps;
		return lerp(edgesOn * 0.55, shown ? 0.95 : 0.08, filt);
	};

	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					{filt > 0.5 ? 'The persistence of a neighbourhood' : 'One illicit transaction, two payments deep'}
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<defs>
					<marker id="egoArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
						<path d="M 0 1 L 9 5 L 0 9 z" fill={C.gold} />
					</marker>
					<marker id="egoArrowC" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
						<path d="M 0 1 L 9 5 L 0 9 z" fill={C.goldBright} />
					</marker>
				</defs>
				{/* edges, with each payment's direction */}
				{E.edges.map(([p, q, , d], k) => {
					const [s, e] = d & 1 ? [p, q] : [q, p];
					const A = P[s],
						B = P[e];
					const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
					const rB = E.hop[e] === 0 ? 15 : 9;
					const x2 = B[0] - ((B[0] - A[0]) / len) * rB,
						y2 = B[1] - ((B[1] - A[1]) / len) * rB;
					const isC = CYC.has(k) && cyc > 0;
					const op = edgeAlpha(k);
					const u = clamp(edgesOn * 1.4 - (RANK.get(k)! / E.edges.length) * 0.4);
					return (
						<g key={k} opacity={op}>
							<line
								x1={A[0]}
								y1={A[1]}
								x2={lerp(A[0], x2, u)}
								y2={lerp(A[1], y2, u)}
								stroke={isC ? C.goldBright : filt > 0 && DEATH.has(k) ? C.teal : filt > 0 ? C.rose : C.gold}
								strokeWidth={isC ? 2.6 : 1.5}
								markerEnd={u > 0.95 && filt < 0.5 ? (isC ? 'url(#egoArrowC)' : 'url(#egoArrow)') : undefined}
							/>
							{/* money moving along the payment */}
							{flow > 0 &&
								[0, 0.5].map((o) => {
									const v = (time * 0.45 + o + k * 0.137) % 1;
									return <circle key={o} cx={lerp(A[0], x2, v)} cy={lerp(A[1], y2, v)} r={2.6} fill={C.goldPale} opacity={flow * 0.9 * Math.sin(Math.PI * v)} />;
								})}
						</g>
					);
				})}
				{/* edge lengths while the filtration runs */}
				{filt > 0 &&
					E.edges.map(([p, q], k) => {
						if (LEN[k] > eps || LEN[k] < 4.5) return null;
						const m = [(P[p][0] + P[q][0]) / 2, (P[p][1] + P[q][1]) / 2];
						return (
							<text key={`l${k}`} x={m[0] + 6} y={m[1] - 6} fill={C.inkDim} fontFamily={F.ui} fontSize={13} opacity={filt * 0.8} stroke={C.bg1} strokeWidth={4} paintOrder="stroke">
								{LEN[k].toFixed(1)}
							</text>
						);
					})}
				{/* transactions */}
				{E.cls.map((c, i) => {
					const on = nodesOn(E.hop[i]);
					const centre = E.hop[i] === 0;
					return (
						<g key={i} opacity={on}>
							{deep > 0 && E.hop[i] === 2 && <circle cx={P[i][0]} cy={P[i][1]} r={13} fill="none" stroke={C.gold} strokeOpacity={0.6 * deep} strokeDasharray="2 3" />}
							<circle cx={P[i][0]} cy={P[i][1]} r={centre ? 12 : 6.5} fill={colOf(c)} stroke={C.bg1} strokeWidth={2} />
							{centre && <circle cx={P[i][0]} cy={P[i][1]} r={19} fill="none" stroke={C.goldBright} strokeWidth={1.6} />}
						</g>
					);
				})}
			</svg>
			{/* legend under the graph */}
			<div style={{ position: 'absolute', left: GX, top: 935, display: 'flex', gap: 26, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: nodesOn(0) }}>
				{[
					[C.rose, 'illicit'],
					[C.teal, 'licit'],
					[C.inkFaint, 'unlabelled']
				].map(([c, l]) => (
					<span key={l} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span style={{ width: 11, height: 11, borderRadius: 6, background: c }} />
						{l}
					</span>
				))}
				<span style={{ color: C.inkFaint }}>step {E.step} · ringed: the transaction</span>
			</div>
			{/* the story so far, on the right */}
			<div style={{ position: 'absolute', left: 1120, top: 300, width: 660, opacity: (1 - filt) * prog(t, a + 0.6, a + 1.4) }}>
				<div style={{ fontFamily: F.body, fontSize: 28, lineHeight: 1.5, color: C.ink, ...enter(t, T.spend + 0.4, 0.8, 8, 3) }}>A transaction can only spend what earlier transactions produced.</div>
				<div style={{ fontFamily: F.ui, fontSize: 18, color: C.inkDim, marginTop: 18, lineHeight: 1.5, ...enter(t, T.never - 0.3, 0.8, 8, 3) }}>
					Of {D.graph.edges.toLocaleString('en-US')} payments, none ever leads back to where it started: the graph has {D.graph.strong_components_larger_than_one === 0 ? 'no directed cycle' : `${D.graph.strong_components_larger_than_one} directed cycles`}.
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.goldBright, marginTop: 44, lineHeight: 1.2, ...enter(t, T.split - 0.1, 0.8, 10, 4) }}>A cycle here: funds split, and later merge again.</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkFaint, marginTop: 12, ...enter(t, T.merge - 0.2, 0.8, 6, 3) }}>
					{E.cycles.length} such cycles in this neighbourhood
				</div>
			</div>
			{/* the barcode */}
			<div style={{ position: 'absolute', left: BX0, top: BY0 - 104, width: BW + 60, opacity: bars }}>
				<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>Barcode</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 6, ...enter(t, T.long - 0.2, 0.8, 4, 2) }}>edge length: how different two transactions are (log scale)</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkFaint, marginTop: 4, ...enter(t, T.long + 0.6, 0.8, 4, 2) }}>
					<span style={{ color: C.teal }}>teal edge</span>: joins two pieces, a bar ends · <span style={{ color: C.rose }}>rose edge</span>: closes a cycle, a bar begins
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: bars }}>
				{[1, 10, 100].map((v) => (
					<g key={v}>
						<line x1={bx(v)} x2={bx(v)} y1={BY0 - 8} y2={BY0 + (H0.length + 4) * ROWH} stroke={C.lineFaint} />
						<text x={bx(v)} y={BY0 + (H0.length + 4) * ROWH + 22} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
							{v}
						</text>
					</g>
				))}
				{/* the sweep */}
				<line x1={bx(eps)} x2={bx(eps)} y1={BY0 - 14} y2={BY0 + (H0.length + 4) * ROWH} stroke={C.goldBright} strokeWidth={1.4} opacity={sweepU > 0 && sweepU < 1 ? 0.9 : 0} />
				{/* H0: every component dies at a tree edge's length; one lives on */}
				{H0.map((k, i) => {
					const end = Math.min(LEN[k], eps);
					return <line key={k} x1={BX0} x2={bx(end)} y1={BY0 + i * ROWH} y2={BY0 + i * ROWH} stroke={C.teal} strokeWidth={7} strokeLinecap="round" opacity={eps >= LEN[k] ? 0.9 : 0.55} />;
				})}
				<line x1={BX0} x2={bx(eps)} y1={BY0 + H0.length * ROWH} y2={BY0 + H0.length * ROWH} stroke={C.teal} strokeWidth={7} strokeLinecap="round" strokeDasharray={sweepU >= 1 ? '10 6' : undefined} opacity={0.55} />
				<text x={BX0 - 14} y={BY0 + (H0.length / 2) * ROWH + 5} fill={C.teal} fontFamily={F.ui} fontSize={16} textAnchor="end">
					H₀
				</text>
				{/* H1: the cycles open, and no triangle ever fills them */}
				{E.births.map((k, j) => {
					const y = BY0 + (H0.length + 2 + j) * ROWH + 6;
					if (eps < LEN[k]) return null;
					return <line key={k} x1={bx(LEN[k])} x2={bx(eps)} y1={y} y2={y} stroke={C.rose} strokeWidth={7} strokeLinecap="round" strokeDasharray={sweepU >= 1 ? '10 6' : undefined} />;
				})}
				<text x={BX0 - 14} y={BY0 + (H0.length + 2.5) * ROWH + 11} fill={C.rose} fontFamily={F.ui} fontSize={16} textAnchor="end">
					H₁
				</text>
			</svg>
			{/* what the models get: nine numbers */}
			<div style={{ position: 'absolute', left: BX0, top: BY0 + (H0.length + 4) * ROWH + 52, width: BW + 40, display: 'flex', flexWrap: 'wrap', gap: '8px 10px', opacity: chips }}>
				<span style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, width: '100%' }}>Nine features for the models:</span>
				{['H₀ deaths: total, maximum, mean', 'H₁ classes', 'essential H₁', 'total H₁ persistence', 'median H₁ birth', 'two cycle ranks'].map((c, i) => (
					<span key={c} style={{ fontFamily: F.ui, fontSize: 14, color: C.ink, padding: '5px 12px', borderRadius: 999, border: `1px solid ${C.line}`, background: C.goldSoft, ...enter(t, T.measure + 0.1 * i, 0.5, 6, 2) }}>
						{c}
					</span>
				))}
			</div>
		</AbsoluteFill>
	);
};
