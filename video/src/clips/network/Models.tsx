/**
 * "A graph convolutional network does no better either: it falls well below a random forest on the
 * same features."
 *
 * Average precision on test steps 35–49 with all 165 features (results/elliptic.json): the forest
 * and boosting see each transaction alone; the GCN (three seeds, scores averaged; each seed's own
 * value marked) and SGC see the whole graph. Below, the illicit F1 that Weber et al. (2019) report on
 * the same split, where the temporal EvolveGCN also stays below the forest.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { T } from './timeline';
import { D } from './data';

const X0 = 820,
	XW = 820;
const x = (v: number) => X0 + v * XW;
const TOP = 380,
	RY = 104;

const ROWS = [
	{ sub: 'each transaction on its own', col: C.gold },
	{ sub: 'each transaction on its own', col: C.gold },
	{ sub: 'the whole graph · ticks: each of three seeds', col: C.violet },
	{ sub: 'the whole graph', col: C.violet }
];

export const Models: React.FC<{ t: number }> = ({ t }) => {
	const a = T.gnn - 0.4;
	const out = prog(t, T.dark - 0.7, T.dark - 0.1, ease);
	if (t < a || out >= 1) return null;
	const axis = prog(t, a + 0.2, a + 1.0, easeOut);
	const on = [prog(t, a + 0.4, a + 1.3, easeOut), prog(t, a + 0.7, a + 1.6, easeOut), prog(t, T.gnn + 0.6, T.gnn + 1.6, easeOut), prog(t, T.gnn + 1.6, T.gnn + 2.6, easeOut)];
	const gap = prog(t, T.falls - 0.2, T.falls + 0.8, easeOut);
	const rf = D.models[0].ap,
		gcn = D.models[2].ap;
	const bottom = TOP + 3 * RY + 40;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Graph convolutional networks
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', left: 260, top: 210, width: 1400, ...enter(t, a + 0.1, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.inkBright }}>The same 165 features, with and without the graph</div>
				<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10 }}>average precision, test steps 35–49</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={axis}>
					{[0, 0.25, 0.5, 0.75, 1].map((v) => (
						<g key={v}>
							<line x1={x(v)} x2={x(v)} y1={TOP - 40} y2={bottom} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={x(v)} y={bottom + 26} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
								{v === 0 ? '0' : v.toFixed(2)}
							</text>
						</g>
					))}
				</g>
				{D.models.map((m, i) => {
					const y = TOP + i * RY;
					const r = ROWS[i];
					const u = on[i];
					return (
						<g key={m.label} opacity={u}>
							<text x={260} y={y + 2} fill={C.ink} fontFamily={F.ui} fontSize={20}>
								{m.label}
							</text>
							<text x={260} y={y + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15}>
								{r.sub}
							</text>
							<rect x={X0} y={y - 11} width={(x(m.ap) - X0) * u} height={22} rx={4} fill={r.col} opacity={0.8} />
							{m.seeds?.map((s) => <line key={s} x1={x(s)} x2={x(s)} y1={y - 19} y2={y + 19} stroke={C.inkBright} strokeWidth={1.6} opacity={0.75 * u} />)}
							<text x={x(m.ap) + 16} y={y + 9} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={30}>
								{m.ap.toFixed(3)}
							</text>
						</g>
					);
				})}
				{/* the gap between the forest and the GCN */}
				<g opacity={gap}>
					<line x1={x(gcn)} x2={x(gcn) + (x(rf) - x(gcn)) * gap} y1={TOP + 2 * RY - 34} y2={TOP + 2 * RY - 34} stroke={C.rose} strokeWidth={1.6} />
					<line x1={x(rf)} x2={x(rf)} y1={TOP - 14} y2={TOP + 2 * RY - 28} stroke={C.rose} strokeDasharray="3 4" opacity={0.8} />
					<text x={(x(gcn) + x(rf)) / 2} y={TOP + 2 * RY - 44} fill={C.rose} fontFamily={F.ui} fontSize={16} textAnchor="middle">
						−{(rf - gcn).toFixed(3)}
					</text>
				</g>
			</svg>
			<div style={{ position: 'absolute', left: 260, top: bottom + 62, width: 1400, opacity: on[3] }}>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim }}>
					{REF.weber2019}, same split, illicit F1:{' '}
					{D.weber.map(([l, v], i) => (
						<span key={l} style={{ color: i === 0 ? C.gold : C.ink }}>
							{i > 0 && <span style={{ color: C.inkFaint }}> · </span>}
							{l} {v.toFixed(3)}
						</span>
					))}
				</div>
				<Cite size={14} style={{ marginTop: 10 }}>
					{[REF.breiman2001, REF.kipf2017, REF.wu2019sgc, REF.pareja2020].join(' · ')}
				</Cite>
			</div>
		</AbsoluteFill>
	);
};
