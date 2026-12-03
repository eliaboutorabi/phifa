/**
 * "And when a large dark market closed, at step forty-three, every model failed. Topology did not
 * help there either."
 *
 * Illicit F1 by test time step (results/elliptic.json): the forest on all features, the forest with
 * graph statistics, neighbour means and topology added, and the GCN. From step 43 every model
 * fails; the forest's average precision after the shutdown is the same with and without topology.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { T } from './timeline';
import { D, fmt } from './data';

const S = D.shutdown;
const X0 = 330,
	XW = 1260;
const x = (step: number) => X0 + ((step - 35) / 14) * XW;
const YT = 340,
	YB = 730;
const y = (f: number) => YB - f * (YB - YT);
const CUT = 43;
const SB = 846,
	SH = 56;
const MAXN = Math.max(...S.illicit);

const LINES = [
	{ key: 'rfAF', col: C.gold, label: 'random forest, all features', w: 2.6 },
	{ key: 'rfTopo', col: C.blue, label: '+ graph statistics, neighbour means and topology', w: 2.2 },
	{ key: 'gcn', col: C.violet, label: 'graph convolutional network', w: 2.2 }
] as const;

/** the polyline through the first `upto` steps (fractional: the last segment is drawn in part) */
function path(v: number[], upto: number): string {
	const pts: string[] = [];
	for (let i = 0; i < v.length; i++) {
		const s = 35 + i;
		if (s <= upto) pts.push(`${x(s)},${y(v[i])}`);
		else {
			const u = upto - (s - 1);
			if (u > 0) pts.push(`${x(s - 1 + u)},${y(v[i - 1] + (v[i] - v[i - 1]) * u)}`);
			break;
		}
	}
	return pts.length ? `M ${pts.join(' L ')}` : '';
}

export const Shutdown: React.FC<{ t: number }> = ({ t }) => {
	const a = T.dark - 0.4;
	const out = prog(t, T.cycles - 0.7, T.cycles - 0.1, ease);
	if (t < a || out >= 1) return null;
	const axis = prog(t, a + 0.2, a + 1.0, easeOut);
	const pre = prog(t, a + 0.6, T.fortyThree - 0.6, easeInOut);
	const cut = prog(t, T.fortyThree - 0.5, T.fortyThree + 0.4, easeOut);
	const post = prog(t, T.failed - 1.6, T.failed + 0.2, easeInOut);
	const upto = 35 + 7 * pre + 7 * post;
	const noHelp = prog(t, T.noHelp - 0.2, T.noHelp + 0.7, easeOut);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					A change of regime
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', left: X0, top: 196, ...enter(t, a + 0.1, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 44, color: C.inkBright }}>Illicit F1, by test time step</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 8, ...enter(t, T.dark + 0.6, 0.8, 4, 2) }}>
					before step 43, the forest on all features: F1 {S.f1Pre.toFixed(2)}, average precision {S.apPre.toFixed(2)}
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{/* after the dark market closed */}
				<g opacity={cut}>
					<rect x={x(CUT - 0.5)} y={YT - 30} width={x(49.5) - x(CUT - 0.5)} height={SB - YT + 30} fill={C.roseSoft} opacity={0.8} />
					<line x1={x(CUT - 0.5)} x2={x(CUT - 0.5)} y1={YT - 30} y2={SB} stroke={C.rose} strokeWidth={1.4} />
				</g>
				<g opacity={axis}>
					{[0, 0.25, 0.5, 0.75, 1].map((f) => (
						<g key={f}>
							<line x1={X0 - 20} x2={x(49) + 20} y1={y(f)} y2={y(f)} stroke={f === 0 ? C.lineStrong : C.lineFaint} />
							<text x={X0 - 32} y={y(f) + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="end">
								{f === 0 ? '0' : f.toFixed(2)}
							</text>
						</g>
					))}
					{S.steps.map((s) => (
						<text key={s} x={x(s)} y={SB + 28} fill={s === CUT ? C.rose : C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
							{s}
						</text>
					))}
					<text x={X0 - 32} y={SB - SH / 2 + 5} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
						illicit
					</text>
				</g>
				{/* illicit transactions in each test step */}
				{S.illicit.map((n, i) => {
					const s = 35 + i;
					const u = prog(t, a + 0.4 + i * 0.05, a + 1.0 + i * 0.05, easeOut);
					const h = (n / MAXN) * SH * u;
					return (
						<g key={s} opacity={axis}>
							<rect x={x(s) - 14} y={SB - h} width={28} height={h} rx={3} fill={C.rose} opacity={0.55} />
							<text x={x(s)} y={SB - h - 6} fill={C.inkDim} fontFamily={F.ui} fontSize={12} textAnchor="middle" opacity={u}>
								{n}
							</text>
						</g>
					);
				})}
				{LINES.map((l) => {
					const v = S[l.key];
					return (
						<g key={l.key}>
							<path d={path(v, upto)} fill="none" stroke={l.col} strokeWidth={l.w} strokeLinejoin="round" />
							{v.map((f, i) => (35 + i <= upto ? <circle key={i} cx={x(35 + i)} cy={y(f)} r={4} fill={l.col} /> : null))}
						</g>
					);
				})}
			</svg>
			{/* the closure */}
			<div style={{ position: 'absolute', left: x(CUT - 0.5) + 26, top: YT - 18, width: x(49.5) - x(CUT - 0.5) - 40, opacity: cut }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 34, color: C.rose }}>Step 43: a large dark market closes</div>
				<Cite size={14} style={{ marginTop: 6 }}>
					{REF.weber2019}
				</Cite>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.ink, marginTop: 22, lineHeight: 1.5, opacity: noHelp, transform: `translateY(${(1 - noHelp) * 8}px)` }}>
					Afterwards {S.postIllicit} of {fmt(S.postN)} transactions are illicit. The forest’s average precision is{' '}
					<span style={{ color: C.blue }}>{S.apPost.topo.toFixed(3)} with topology</span> and <span style={{ color: C.inkBright }}>{S.apPost.AF.toFixed(3)} without</span>.
				</div>
			</div>
			{/* legend */}
			<div style={{ position: 'absolute', left: X0, top: SB + 62, display: 'flex', gap: 34, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: axis }}>
				{LINES.map((l) => (
					<span key={l.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
						<span style={{ width: 24, height: 3, borderRadius: 2, background: l.col }} />
						{l.label}
					</span>
				))}
			</div>
		</AbsoluteFill>
	);
};
