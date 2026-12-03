/**
 * "First, a positive control. We plant rings of two to twelve steps among ordinary accounts. Exact
 * counts find every ring up to five steps, and none beyond. Components find every ring, but also flag
 * one ordinary transfer in twenty. The Hodge decomposition tells ring payments from ordinary ones at
 * any length."
 *
 * results/aml.json, verify.planted_rings: 40 rings of each length planted in one TransXion test
 * block; the share of ring transfers each construction flags (the Hodge gradient share flags a
 * transfer below the 5th percentile of ordinary ones, so it flags 5% of them by construction), and
 * the Hodge gradient share's AUC against ordinary transfers. Colours as on the site's chart.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut } from '../../lib/anim';
import { Scene } from './kit';
import { T } from './timeline';
import { D, fmt, pct } from './data';

const P = D.control;
const X0 = 760,
	XW = 860,
	YT = 360,
	YB = 760;
const x = (k: number) => X0 + ((k - 2) / 10) * XW;
const y = (v: number) => YB - v * (YB - YT);

const SERIES = [
	{ key: 'exact', label: 'exact cycle counts (to five steps)', color: C.amber, vals: P.exact, at: T.exactCounts, normal: P.normal.exact },
	{ key: 'scc', label: 'strongly connected components', color: C.teal, vals: P.scc, at: T.components, normal: P.normal.scc },
	{ key: 'hodge', label: 'Hodge gradient share, below the 5th percentile of ordinary transfers', color: C.violet, vals: P.hodge, at: T.hodgeTells, normal: P.normal.hodge }
] as const;

/** a ring of k accounts, drawn as a circle of dots with arrows between them */
const Ring: React.FC<{ k: number; cx: number; cy: number; on: number }> = ({ k, cx, cy, on }) => {
	const R = 120;
	const pts = Array.from({ length: k }, (_, i) => {
		const th = -Math.PI / 2 + (2 * Math.PI * i) / k;
		return [cx + R * Math.cos(th), cy + R * Math.sin(th)];
	});
	return (
		<g opacity={on}>
			<defs>
				<marker id="ctlArrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth={9} markerHeight={9} orient="auto" markerUnits="userSpaceOnUse">
					<path d="M 0 1 L 9 5 L 0 9 z" fill={C.rose} />
				</marker>
			</defs>
			{pts.map((A, i) => {
				const B = pts[(i + 1) % k];
				const th0 = Math.atan2(A[1] - cy, A[0] - cx),
					th1 = Math.atan2(B[1] - cy, B[0] - cx);
				let d = th1 - th0;
				if (d <= 0) d += 2 * Math.PI;
				const pad = 0.13;
				const s = th0 + pad,
					e = th0 + d - pad;
				const large = e - s > Math.PI ? 1 : 0;
				return (
					<path
						key={i}
						d={`M ${cx + R * Math.cos(s)} ${cy + R * Math.sin(s)} A ${R} ${R} 0 ${large} 1 ${cx + R * Math.cos(e)} ${cy + R * Math.sin(e)}`}
						fill="none"
						stroke={C.rose}
						strokeWidth={2.2}
						markerEnd="url(#ctlArrow)"
					/>
				);
			})}
			{pts.map(([px, py], i) => (
				<circle key={i} cx={px} cy={py} r={7} fill={C.rose} stroke={C.bg1} strokeWidth={2} />
			))}
		</g>
	);
};

export const Control: React.FC<{ t: number }> = ({ t }) => {
	const a = T.control - 0.4;
	const axes = prog(t, T.plant - 0.3, T.plant + 0.7, easeOut);
	// the planted ring runs through the lengths while the narration names them, then rests on six
	const L = P.lengths;
	const step = Math.floor(Math.max(0, t - T.plant) / 0.55);
	const k = t < T.exactCounts - 0.3 ? L[step % L.length] : 6;
	const none = prog(t, T.none - 0.3, T.none + 0.5);
	const flag = prog(t, T.flag - 0.2, T.flag + 0.6);
	const auc = prog(t, T.hodgeTells + 1.6, T.hodgeTells + 2.6, easeOut);
	return (
		<Scene
			t={t}
			a={a}
			b={T.bench - 0.1}
			eyebrow="A positive control"
			title="Rings planted among ordinary accounts"
			sub={`${P.rings} rings of each length in one TransXion test block · share of the rings’ transfers each construction flags`}
		>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<Ring k={k} cx={420} cy={560} on={axes} />
				<text x={420} y={566} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={44} textAnchor="middle" opacity={axes}>
					{k}
				</text>
				<text x={420} y={596} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle" opacity={axes}>
					steps
				</text>

				{/* axes */}
				<g opacity={axes}>
					{[0, 0.25, 0.5, 0.75, 1].map((v) => (
						<g key={v}>
							<line x1={X0} x2={X0 + XW} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={X0 - 14} y={y(v) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="end">
								{Math.round(v * 100)}%
							</text>
						</g>
					))}
					{L.map((l) => (
						<text key={l} x={x(l)} y={YB + 28} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
							{l}
						</text>
					))}
					<text x={X0 + XW / 2} y={YB + 56} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						steps in the ring
					</text>
					{/* where exact counts stop */}
					<line x1={x(5.5)} x2={x(5.5)} y1={YT - 10} y2={YB} stroke={C.amber} strokeOpacity={0.5 * none} strokeDasharray="4 5" />
					<text x={x(5.5) + 10} y={y(0.82)} fill={C.amber} fontFamily={F.ui} fontSize={14} opacity={none}>
						beyond five: none
					</text>
				</g>

				{/* the three constructions */}
				{SERIES.map((s) => {
					const on = prog(t, s.at - 0.3, s.at + 1.2, easeOut);
					if (on <= 0) return null;
					const pts = L.map((l, i) => [x(l), y(s.vals[i])]);
					const n = Math.max(1, Math.ceil(on * pts.length));
					const off = s.key === 'scc' ? -3 : 0;
					return (
						<g key={s.key}>
							<polyline points={pts.slice(0, n).map((p) => `${p[0]},${p[1] + off}`).join(' ')} fill="none" stroke={s.color} strokeWidth={s.key === 'exact' ? 3 : 2.2} />
							{pts.slice(0, n).map((p, i) => (
								<circle key={i} cx={p[0]} cy={p[1] + off} r={5} fill={s.color} />
							))}
						</g>
					);
				})}

				{/* ordinary transfers flagged */}
				<g opacity={flag}>
					<line x1={X0 + XW + 14} x2={X0 + XW + 30} y1={y(P.normal.scc)} y2={y(P.normal.scc)} stroke={C.teal} strokeWidth={3} />
					<text x={X0 + XW + 40} y={y(P.normal.scc) - 26} fill={C.teal} fontFamily={F.ui} fontSize={15}>
						{pct(P.normal.scc)} of {fmt(P.normalEdges)}
					</text>
					<text x={X0 + XW + 40} y={y(P.normal.scc) - 6} fill={C.teal} fontFamily={F.ui} fontSize={15}>
						ordinary transfers flagged
					</text>
				</g>

				{/* the Hodge decomposition's AUC at each length */}
				<g opacity={auc}>
					<text x={X0 - 40} y={YB + 104} fill={C.violet} fontFamily={F.ui} fontSize={15} textAnchor="end">
						Hodge AUC
					</text>
					{L.map((l, i) => (
						<text key={l} x={x(l)} y={YB + 104} fill={C.violet} fontFamily={F.ui} fontSize={15} textAnchor="middle">
							{P.auc[i].toFixed(2)}
						</text>
					))}
				</g>
			</svg>
			{/* legend */}
			<div style={{ position: 'absolute', left: X0, top: YB + 136, width: XW, display: 'flex', flexWrap: 'wrap', columnGap: 34, rowGap: 8, fontFamily: F.ui, fontSize: 15, color: C.inkDim }}>
				{SERIES.map((s) => (
					<div key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: prog(t, s.at - 0.3, s.at + 0.6) }}>
						<span style={{ width: 22, height: 3, background: s.color, borderRadius: 2 }} />
						{s.label}
					</div>
				))}
			</div>
		</Scene>
	);
};
