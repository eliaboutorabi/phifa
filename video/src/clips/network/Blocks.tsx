/**
 * "On its own, the topology block does carry signal. But it is geometry, not homology. Most
 * neighbourhoods are trees, and for a tree, persistence simply records the edge lengths. Summarise
 * those lengths directly, with no homology at all, and the models do better."
 *
 * Average precision of each block without the transaction's features (results/elliptic.json):
 * bars for the random forest, diamonds for gradient boosting, against the base rate. The topology
 * block splits into its H0 summaries (edge lengths), its H1 summaries and its cycle ranks; plain
 * edge-length statistics beat it. On the right, a toy tree whose H0 bars are its edge lengths.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D } from './data';
import { Diamond } from './Adds';

const B = Object.fromEntries(D.blocks.map((b) => [b.key, b]));
const AXMAX = 0.35;
const X0 = 540,
	XW = 560;
const x = (v: number) => X0 + (v / AXMAX) * XW;
const TOP = 350;
const ROWS = [
	{ key: 'graph', y: TOP, col: C.inkDim, sub: false },
	{ key: 'topo', y: TOP + 84, col: C.blue, sub: false },
	{ key: 'topo_h0', y: TOP + 146, col: C.blue, sub: true },
	{ key: 'topo_h1', y: TOP + 198, col: C.blue, sub: true },
	{ key: 'topo_cycle_rank', y: TOP + 250, col: C.blue, sub: true },
	{ key: 'geo', y: TOP + 344, col: C.teal, sub: false }
];
const BOTTOM = TOP + 390;

// the toy tree, in the right-hand panel
const PX = 1250,
	PY = 250,
	PW = 560,
	PH = 600;
const TN: [number, number][] = [
	[280, 100],
	[165, 150],
	[395, 150],
	[95, 228],
	[225, 232],
	[465, 228]
];
const TE: [number, number, number][] = [
	[0, 1, 2.4],
	[0, 2, 1.3],
	[1, 3, 3.6],
	[1, 4, 0.9],
	[2, 5, 2.0]
];
const TS = [...TE].sort((a, b) => a[2] - b[2]);
const BX = PX + 70,
	BU = 105,
	BY = PY + 330,
	BR = 24;

export const Blocks: React.FC<{ t: number }> = ({ t }) => {
	const a = T.alone - 0.4;
	const out = prog(t, T.gnn - 0.7, T.gnn - 0.1, ease);
	if (t < a || out >= 1) return null;
	const axis = prog(t, a + 0.2, a + 1.0, easeOut);
	const on: Record<string, number> = {
		graph: prog(t, a + 0.5, a + 1.4, easeOut),
		topo: prog(t, T.alone + 1.5, T.alone + 2.4, easeOut),
		topo_h0: prog(t, T.geometry + 0.3, T.geometry + 1.1, easeOut),
		topo_h1: prog(t, T.notHomology - 0.6, T.notHomology + 0.2, easeOut),
		topo_cycle_rank: prog(t, T.notHomology - 0.2, T.notHomology + 0.6, easeOut),
		geo: prog(t, T.summarise + 0.6, T.summarise + 1.6, easeOut)
	};
	const tags = prog(t, T.notHomology + 0.3, T.notHomology + 1.0);
	const better = prog(t, T.better - 0.4, T.better + 0.5);
	const tree = prog(t, T.trees - 0.3, T.trees + 0.7, easeOut);
	const lens = prog(t, T.tree - 0.2, T.tree + 0.6);
	const rec = (i: number) => prog(t, T.records - 0.3 + 0.25 * i, T.records + 0.3 + 0.25 * i, easeOut);
	const sum = prog(t, T.summarise - 0.2, T.summarise + 0.6);
	const treeShare = 1 - D.cycles.near_coarse.share_labelled_in_cycle;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					{tags > 0.5 ? 'Geometry, not homology' : 'Each block on its own'}
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', left: 170, top: 210, width: 960, ...enter(t, a + 0.1, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>Without the transaction’s features</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 8 }}>average precision, test steps 35–49 · bar: random forest · ◆ gradient boosting</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={axis}>
					{[0, 0.1, 0.2, 0.3].map((v) => (
						<g key={v}>
							<line x1={x(v)} x2={x(v)} y1={TOP - 30} y2={BOTTOM} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={x(v)} y={BOTTOM + 26} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
								{v === 0 ? '0' : v.toFixed(1)}
							</text>
						</g>
					))}
					<line x1={x(D.counts.base)} x2={x(D.counts.base)} y1={TOP - 30} y2={BOTTOM} stroke={C.inkDim} strokeDasharray="3 4" />
					<text x={x(D.counts.base)} y={BOTTOM + 52} fill={C.inkDim} fontFamily={F.ui} fontSize={14} textAnchor="middle">
						base rate {D.counts.base.toFixed(3)}
					</text>
				</g>
				{/* the topology block's parts */}
				<path
					d={`M ${180} ${ROWS[1].y + 14} V ${ROWS[4].y} H ${192}`}
					fill="none"
					stroke={C.blue}
					strokeOpacity={0.4 * on.topo_h0}
				/>
				{ROWS.map((r) => {
					const b = B[r.key];
					const u = on[r.key];
					const dim = r.key === 'topo_h1' || r.key === 'topo_cycle_rank' ? 1 - 0.45 * tags : 1;
					return (
						<g key={r.key} opacity={u * dim}>
							<text x={r.sub ? 200 : 170} y={r.y + 6} fill={r.sub ? C.inkDim : C.ink} fontFamily={F.ui} fontSize={r.sub ? 16 : 18}>
								{b.label}
							</text>
							<rect x={X0} y={r.y - (r.sub ? 6 : 8)} width={Math.max(0, x(b.rf) - X0) * u} height={r.sub ? 12 : 16} rx={3} fill={r.col} opacity={r.sub ? 0.6 : 0.85} />
							<Diamond cx={x(b.hgb)} cy={r.y} r={r.sub ? 7 : 9} fill={r.col} opacity={u} />
							<text x={Math.max(x(b.rf), x(b.hgb)) + 18} y={r.y + 5} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
								{b.rf.toFixed(3)} · {b.hgb.toFixed(3)}
							</text>
						</g>
					);
				})}
				{/* what each part is */}
				<g opacity={tags}>
					<text x={x(B.topo_h0.hgb) + 130} y={ROWS[2].y + 5} fill={C.blue} fontFamily={F.ui} fontSize={15}>
						← edge lengths
					</text>
					<path d={`M ${x(0.2) - 6} ${ROWS[3].y - 8} q 8 0 8 8 v ${ROWS[4].y - ROWS[3].y} q 0 8 -8 8`} fill="none" stroke={C.inkFaint} strokeOpacity={0.7} />
					<text x={x(0.2) + 14} y={(ROWS[3].y + ROWS[4].y) / 2 + 9} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
						the homology: barely above the base rate
					</text>
				</g>
				{/* edge lengths beat the block that holds them */}
				<text x={170} y={BOTTOM + 96} fill={C.teal} fontFamily={F.ui} fontSize={16} opacity={better}>
					Better than the topology block: +{D.geoVsTopo.rf.mean.toFixed(3)} for the forest (95%: {D.geoVsTopo.rf.lo.toFixed(2)} to {D.geoVsTopo.rf.hi.toFixed(2)}), +{D.geoVsTopo.hgb.mean.toFixed(3)} for boosting
				</text>
			</svg>
			{/* a tree, and its barcode */}
			<div style={{ position: 'absolute', left: PX, top: PY, width: PW, height: PH, ...panelStyle, opacity: tree, transform: `translateY(${(1 - tree) * 14}px)` }} />
			<div style={{ position: 'absolute', left: PX + 34, top: PY + 26, width: PW - 68, opacity: tree }}>
				<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
					<span style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>A tree</span>
					<span style={{ fontFamily: F.ui, fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.inkFaint }}>illustration</span>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 6 }}>
					{Math.round(100 * treeShare)}% of labelled transactions have no cycle within two payments
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: tree }}>
				{TE.map(([p, q, l], k) => {
					const i = TS.findIndex((e) => e === TE[k]);
					const hl = rec(i) * (1 - rec(i + 1) * (i < TS.length - 1 ? 1 : 0));
					const m = [(TN[p][0] + TN[q][0]) / 2, (TN[p][1] + TN[q][1]) / 2];
					return (
						<g key={k}>
							<line x1={PX + TN[p][0]} y1={PY + TN[p][1]} x2={PX + TN[q][0]} y2={PY + TN[q][1]} stroke={hl > 0.3 ? C.goldBright : C.teal} strokeWidth={1.8 + 1.4 * hl} opacity={0.85} />
							<text
								x={PX + m[0] + (TN[q][0] < TN[p][0] ? -10 : 10)}
								y={PY + m[1] - 6}
								fill={hl > 0.3 ? C.goldBright : C.inkDim}
								fontFamily={F.ui}
								fontSize={15}
								textAnchor={TN[q][0] < TN[p][0] ? 'end' : 'start'}
								opacity={lens}
								stroke={C.bg2}
								strokeWidth={4}
								paintOrder="stroke"
							>
								{l.toFixed(1)}
							</text>
						</g>
					);
				})}
				{TN.map(([nx, ny], i) => (
					<circle key={i} cx={PX + nx} cy={PY + ny} r={i === 0 ? 9 : 6.5} fill={i === 0 ? C.goldBright : C.inkFaint} stroke={C.bg1} strokeWidth={2} />
				))}
				{/* H0: each bar dies at one edge's length */}
				<g opacity={prog(t, T.records - 0.6, T.records)}>
					<text x={BX - 16} y={BY + 2 * BR + 6} fill={C.teal} fontFamily={F.ui} fontSize={16} textAnchor="end">
						H₀
					</text>
					{[0, 1, 2, 3, 4].map((v) => (
						<g key={v}>
							<line x1={BX + v * BU} x2={BX + v * BU} y1={BY - 14} y2={BY + 6 * BR} stroke={C.lineFaint} />
							<text x={BX + v * BU} y={BY + 6 * BR + 20} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="middle">
								{v}
							</text>
						</g>
					))}
					{TS.map(([, , l], i) => (
						<g key={i}>
							<line x1={BX} x2={BX + l * BU * rec(i)} y1={BY + i * BR} y2={BY + i * BR} stroke={C.teal} strokeWidth={7} strokeLinecap="round" />
							<text x={BX + l * BU + 14} y={BY + i * BR + 5} fill={C.inkDim} fontFamily={F.ui} fontSize={14} opacity={rec(i)}>
								{l.toFixed(1)}
							</text>
						</g>
					))}
					<line x1={BX} x2={BX + 4.4 * BU} y1={BY + 5 * BR} y2={BY + 5 * BR} stroke={C.teal} strokeWidth={7} strokeLinecap="round" strokeDasharray="10 6" opacity={0.55 * rec(4)} />
				</g>
			</svg>
			<div style={{ position: 'absolute', left: PX + 34, top: BY + 6 * BR + 44, width: PW - 68, fontFamily: F.ui, fontSize: 15, color: C.inkDim, lineHeight: 1.45, opacity: tree * rec(4) }}>
				The bars end at the edge lengths: persistence records them, no more.
				<div style={{ color: C.teal, marginTop: 8, opacity: sum }}>Summarised directly: mean, median, maximum, minimum, sum and spread of the lengths.</div>
			</div>
		</AbsoluteFill>
	);
};
