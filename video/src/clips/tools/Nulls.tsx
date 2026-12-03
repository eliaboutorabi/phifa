/**
 * "For a window of returns, that is an elliptical twin … For a map of firms, labels are shuffled
 * only among firms with nearly the same linear score. For a payment graph, a rewiring keeps every
 * account's number of payments, but breaks the cycles." Three panels, each null drawn as it acts
 * (scripts/prepare-tools.ts): the window before Lehman and its twin, labels shuffled within score
 * bins, and receivers shuffled among transfers.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter, lerp } from '../../lib/anim';
import { Eyebrow, IconChip, panelStyle } from '../../components/ui';
import { MarketsIcon, FailureIcon, LaunderingIcon } from '../../icons';
import data from '../../data/tools.json';
import { T } from './timeline';

const W = 560,
	H = 650,
	FW = 480,
	FH = 320,
	TOP = 220;
const XS = [80, 680, 1280];

const Panel: React.FC<{
	t: number;
	i: number;
	a: number;
	icon: Parameters<typeof IconChip>[0]['icon'];
	color: string;
	bg: string;
	eyebrow: string;
	title: string;
	caption: React.ReactNode;
	used: string;
	children: React.ReactNode;
}> = ({ t, i, a, icon, color, bg, eyebrow, title, caption, used, children }) => (
	<div style={{ position: 'absolute', left: XS[i], top: TOP, width: W, height: H, ...panelStyle, padding: '30px 40px', boxSizing: 'border-box', ...enter(t, a, 0.8, 24, 8) }}>
		<Eyebrow size={14}>
			<IconChip icon={icon} size={34} color={color} bg={bg} />
			{eyebrow}
		</Eyebrow>
		<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 38, color: C.inkBright, margin: '16px 0 14px' }}>{title}</div>
		<div style={{ height: FH }}>{children}</div>
		<div style={{ fontFamily: F.ui, fontSize: 17, lineHeight: 1.45, color: C.ink, marginTop: 18 }}>{caption}</div>
		<div style={{ position: 'absolute', left: 40, bottom: 26, fontFamily: F.ui, fontSize: 14, color: C.inkFaint, letterSpacing: '0.04em' }}>{used}</div>
	</div>
);

// ---- 1. the elliptical twin ------------------------------------------------------------------
const WR = data.window.real as [number, number][];
const WT = data.window.twin as [number, number][];
const sdOf = (k: 0 | 1) => Math.sqrt(WR.reduce((s, p) => s + p[k] * p[k], 0) / WR.length);
const SD = [sdOf(0), sdOf(1)];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDay = (d: string) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`;

const Twin: React.FC<{ t: number }> = ({ t }) => {
	const u = prog(t, T.twin, T.random + 0.6, easeInOut);
	const X = (v: number) => FW / 2 + (v / SD[0]) * 62;
	const Y = (v: number) => FH / 2 - (v / SD[1]) * 54;
	return (
		<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
			<line x1={0} x2={FW} y1={FH / 2} y2={FH / 2} stroke={C.lineFaint} />
			<line x1={FW / 2} x2={FW / 2} y1={0} y2={FH} stroke={C.lineFaint} />
			{/* the window's covariance: the same ellipse for both clouds */}
			<ellipse cx={FW / 2} cy={FH / 2} rx={2 * 62} ry={2 * 54} fill="none" stroke={C.gold} strokeOpacity={0.6} strokeDasharray="5 5" />
			{WR.map((p, i) => {
				const q = WT[i];
				return <circle key={i} cx={X(lerp(p[0], q[0], u))} cy={Y(lerp(p[1], q[1], u))} r={4.2} fill={u < 0.5 ? C.goldBright : C.teal} opacity={0.9} />;
			})}
			<text x={0} y={16} fill={C.inkDim} fontFamily={F.ui} fontSize={15} opacity={1 - prog(u, 0, 0.35)}>
				The four US indices, {fmtDay(data.window.start)} – {fmtDay(data.window.end)} 2008
			</text>
			<text x={0} y={16} fill={C.teal} fontFamily={F.ui} fontSize={15} opacity={prog(u, 0.65, 1)}>
				Its elliptical twin
			</text>
			<text x={FW} y={FH - 6} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
				first two principal axes, each in its own sd
			</text>
		</svg>
	);
};

// ---- 2. labels shuffled within score bins ---------------------------------------------------
const SN = data.scoreNull;
const NB = SN.bins;
const PER = SN.firms.length / NB;
const states = [SN.firms.map((f) => f.y), ...SN.shuffles] as number[][];
/** rows (within its bin) of the cases in state k, bin b */
const rowsOf = (k: number, b: number) =>
	SN.firms
		.map((f, i) => ({ f, i }))
		.filter(({ f }) => f.bin === b)
		.map(({ i }, row) => ({ row, y: states[k][i] }))
		.filter((r) => r.y)
		.map((r) => r.row);

const ScoreNull: React.FC<{ t: number }> = ({ t }) => {
	const colW = FW / NB,
		rowH = (FH - 46) / PER;
	// three shuffles, one after another
	const s0 = T.shuffled - 0.1,
		s3 = T.score + 0.6;
	const step = (s3 - s0) / 3;
	const k = Math.min(2, Math.max(0, Math.floor((t - s0) / step)));
	const within = t < s0 ? 0 : easeInOut(Math.min(1, ((t - s0) % step) / (step * 0.6)));
	const from = t < s0 ? 0 : k,
		to = t < s0 ? 0 : k + 1;
	return (
		<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
			{Array.from({ length: NB }, (_, b) => {
				const x = colW * (b + 0.5);
				const A = rowsOf(from, b),
					B2 = rowsOf(to, b);
				return (
					<g key={b}>
						{b > 0 && <line x1={colW * b} x2={colW * b} y1={0} y2={FH - 40} stroke={C.lineFaint} />}
						{Array.from({ length: PER }, (_, r) => (
							<circle key={r} cx={x} cy={FH - 50 - r * rowH} r={5.2} fill={C.bg4} stroke={C.inkGhost} strokeWidth={1} />
						))}
						{/* the cases move within their bin; their number does not change */}
						{A.map((r, j) => (
							<circle key={`c${j}`} cx={x} cy={FH - 50 - lerp(r, B2[j], within) * rowH} r={6.4} fill={C.rose} />
						))}
						<text x={x} y={FH - 18} fill={C.rose} fontFamily={F.ui} fontSize={15} textAnchor="middle">
							{A.length}
						</text>
					</g>
				);
			})}
			<text x={0} y={FH + 4} fill={C.inkFaint} fontFamily={F.ui} fontSize={13}>
				cases per bin
			</text>
			<text x={FW} y={FH + 4} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
				linear score →
			</text>
		</svg>
	);
};

// ---- 3. the rewired payment graph ------------------------------------------------------------
const RW = data.rewiring;
const POS = RW.pos as [number, number][];
const TR = RW.transfers as [number, number][];
const RE = RW.rewired as [number, number][];
const RING = new Set(RW.ring as number[]);

const Rewire: React.FC<{ t: number }> = ({ t }) => {
	const u = prog(t, T.rewiring + 0.2, T.breaks + 0.6, easeInOut);
	const P = POS.map(([x, y]) => [FW / 2 + x * 150, FH / 2 + y * 140] as [number, number]);
	const deg = RW.degrees as [number, number][];
	return (
		<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
			<defs>
				<marker id="arrG" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
					<path d="M 0 0 L 10 5 L 0 10 z" fill={C.gold} />
				</marker>
				<marker id="arrR" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
					<path d="M 0 0 L 10 5 L 0 10 z" fill={C.rose} />
				</marker>
			</defs>
			{TR.map(([s, d], i) => {
				const d2 = RE[i][1];
				const [x1, y1] = P[s];
				const tx = lerp(P[d][0], P[d2][0], u),
					ty = lerp(P[d][1], P[d2][1], u);
				// stop short of the receiver's circle
				const L = Math.hypot(tx - x1, ty - y1) || 1;
				const x2 = tx - ((tx - x1) / L) * 15,
					y2 = ty - ((ty - y1) / L) * 15;
				const ring = RW.inRing[i] && u < 0.5;
				return (
					<line
						key={i}
						x1={x1}
						y1={y1}
						x2={x2}
						y2={y2}
						stroke={ring ? C.rose : C.gold}
						strokeOpacity={ring ? 0.95 : 0.55}
						strokeWidth={ring ? 2.4 : 1.4}
						markerEnd={ring ? 'url(#arrR)' : 'url(#arrG)'}
					/>
				);
			})}
			{P.map(([x, y], i) => (
				<g key={i}>
					<circle cx={x} cy={y} r={11} fill={RING.has(i) ? lerp(1, 0, u) > 0.5 ? C.roseSoft : C.bg3 : C.bg3} stroke={RING.has(i) && u < 0.5 ? C.rose : C.inkFaint} strokeWidth={1.4} />
					<text x={x} y={y + 4.5} fill={C.inkDim} fontFamily={F.mono} fontSize={11} textAnchor="middle" opacity={prog(t, T.rewiring - 0.2, T.rewiring + 0.4)}>
						{deg[i][0]}·{deg[i][1]}
					</text>
				</g>
			))}
			<text x={FW} y={FH + 4} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
				out · in payments per account
			</text>
		</svg>
	);
};

export const Nulls: React.FC<{ t: number }> = ({ t }) => {
	const a = T.window - 0.45;
	const out = prog(t, T.beats - 0.5, T.beats + 0.1, ease);
	if (t < a || out >= 1) return null;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Three null models
				</Eyebrow>
			</div>
			<Panel
				t={t}
				i={0}
				a={a}
				icon={MarketsIcon}
				color={C.gold}
				bg={C.goldSoft}
				eyebrow="Returns"
				title="Elliptical twin"
				caption="Each day keeps its distance from the centre, in the window’s own covariance, and gets a random direction: the same covariance and tails, nothing else."
				used="Study 1 · markets"
			>
				<Twin t={t} />
			</Panel>
			<Panel
				t={t}
				i={1}
				a={T.firms - 0.4}
				icon={FailureIcon}
				color={C.amber}
				bg="rgba(244, 181, 95, 0.12)"
				eyebrow="Firms"
				title="Linear-score null"
				caption="Labels are shuffled only within narrow bins of a linear score, so each bin keeps its rate of fraud or failure."
				used="Studies 2 and 3 · fraud and failure"
			>
				<ScoreNull t={t} />
			</Panel>
			<Panel
				t={t}
				i={2}
				a={T.payment - 0.4}
				icon={LaunderingIcon}
				color={C.rose}
				bg={C.roseSoft}
				eyebrow="Payments"
				title="Rewired graph"
				caption="Receivers are shuffled among the transfers: every account keeps how many payments it sends and receives, and the ring is gone."
				used="Study 5 · laundering rings"
			>
				<Rewire t={t} />
			</Panel>
		</AbsoluteFill>
	);
};
