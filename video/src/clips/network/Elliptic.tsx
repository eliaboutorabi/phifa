/**
 * "We test it on the standard benchmark of Weber and colleagues: over two hundred thousand Bitcoin
 * transactions in forty-nine time steps, four and a half thousand of them labelled illicit. We train
 * on the first thirty-four steps and test on the last fifteen." (results/elliptic.json)
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { T } from './timeline';
import { D, fmt } from './data';

const STEPS = D.graph.weak_components;
const TRAIN = 34;
const BW = 26,
	GAP = 6,
	SX = (1920 - STEPS * (BW + GAP) + GAP) / 2,
	SY = 600;

export const Elliptic: React.FC<{ t: number }> = ({ t }) => {
	const a = T.data - 0.4;
	const out = prog(t, T.spend - 0.7, T.spend - 0.1, ease);
	if (t < a || out >= 1) return null;
	const stats = [
		[fmt(D.graph.nodes), 'Bitcoin transactions', T.bitcoin - 0.3],
		[fmt(D.graph.edges), 'payments between them', T.bitcoin + 0.3],
		[String(STEPS), 'time steps, each one connected graph', T.fortyNine - 0.3],
		[fmt(D.counts.illicit), `labelled illicit, ${fmt(D.counts.licit)} licit`, T.illicit - 0.5]
	] as const;
	const strip = prog(t, T.fortyNine - 0.4, T.fortyNine + 1.2, easeOut);
	const train = prog(t, T.thirtyFour - 0.3, T.thirtyFour + 0.6);
	const test = prog(t, T.fifteen - 0.4, T.fifteen + 0.5);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Study 4 · the Elliptic benchmark
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', top: 250, width: '100%', display: 'flex', justifyContent: 'center', gap: 90 }}>
				{stats.map(([v, l, at]) => (
					<div key={l} style={{ display: 'grid', justifyItems: 'start', ...enter(t, at, 0.8, 12, 5) }}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 76, lineHeight: 1, color: l.startsWith('labelled') ? C.rose : C.inkBright }}>{v}</div>
						<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10, maxWidth: 250, lineHeight: 1.4 }}>{l}</div>
					</div>
				))}
			</div>
			<Cite size={15} style={{ position: 'absolute', left: SX, top: 440, ...enter(t, T.weber - 0.2, 0.7, 6, 3) }}>
				{REF.weber2019}
			</Cite>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{Array.from({ length: STEPS }, (_, i) => {
					const isTest = i >= TRAIN;
					const on = Math.min(1, Math.max(0, strip * 1.5 - (i / STEPS) * 0.5));
					const hl = isTest ? test : train;
					return (
						<rect
							key={i}
							x={SX + i * (BW + GAP)}
							y={SY}
							width={BW}
							height={54}
							rx={5}
							fill={isTest ? C.tealSoft : C.goldSoft}
							stroke={isTest ? C.teal : C.gold}
							strokeOpacity={0.25 + 0.6 * hl}
							opacity={on}
						/>
					);
				})}
				{[1, 10, 20, 30, 34, 35, 40, 49].map((s) => (
					<text key={s} x={SX + (s - 1) * (BW + GAP) + BW / 2} y={SY + 82} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle" opacity={strip}>
						{s}
					</text>
				))}
				<g opacity={train}>
					<line x1={SX} x2={SX + TRAIN * (BW + GAP) - GAP} y1={SY - 22} y2={SY - 22} stroke={C.gold} />
					<text x={SX} y={SY - 36} fill={C.gold} fontFamily={F.ui} fontSize={17}>
						Train · steps 1–34 · {fmt(D.counts.train)} labelled
					</text>
				</g>
				<g opacity={test}>
					<line x1={SX + TRAIN * (BW + GAP)} x2={SX + STEPS * (BW + GAP) - GAP} y1={SY - 22} y2={SY - 22} stroke={C.teal} />
					<text x={SX + STEPS * (BW + GAP) - GAP} y={SY - 36} fill={C.teal} fontFamily={F.ui} fontSize={17} textAnchor="end">
						Test · steps 35–49 · {fmt(D.counts.test)} labelled, {fmt(D.counts.testIllicit)} illicit
					</text>
				</g>
				<text x={960} y={SY + 130} fill={C.inkDim} fontFamily={F.ui} fontSize={16} textAnchor="middle" opacity={strip}>
					Time steps about two weeks apart; no payment crosses from one step to another
				</text>
			</svg>
		</AbsoluteFill>
	);
};
