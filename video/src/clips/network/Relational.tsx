/**
 * "Markets and maps of firms are clouds of points. The case for topology is stronger where the data
 * are relational: payments, where a cycle can mean something."
 *
 * A cloud of points, where shape comes only from distances, beside a payment graph, where an edge is
 * a payment and a ring of payments returns money to where it started (the toy window of Study 5's
 * playground, as in the intro).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter, rng, clamp } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { PaymentGraph } from '../../components/PaymentGraph';
import { T } from './timeline';

// a seeded cloud: two loose clusters and a thin bridge, so it has some shape of its own
const CLOUD = (() => {
	const r = rng(11);
	const g = () => {
		let s = 0;
		for (let k = 0; k < 6; k++) s += r();
		return (s - 3) / 1.0;
	};
	return Array.from({ length: 260 }, (_, i) => {
		const k = i % 3;
		const c = k === 0 ? [-0.45, 0.1] : k === 1 ? [0.4, -0.12] : [0, 0];
		const sp = k === 2 ? [0.5, 0.06] : [0.17, 0.2];
		return [c[0] + sp[0] * g(), c[1] + sp[1] * g()] as [number, number];
	});
})();

const PW = 720,
	PH = 560,
	TOP = 250,
	LX = 170,
	RX = 1920 - 170 - PW;

export const Relational: React.FC<{ t: number }> = ({ t }) => {
	const a = T.cloud - 0.1;
	const out = prog(t, T.data - 0.7, T.data - 0.1, ease);
	if (t < a || out >= 1) return null;
	const left = prog(t, a, a + 0.9, easeOut);
	const right = prog(t, T.relational - 0.3, T.relational + 0.7, easeOut);
	const focus = prog(t, T.cycle - 0.2, T.cycle + 0.9);
	const box = (x: number, on: number): React.CSSProperties => ({
		position: 'absolute',
		left: x,
		top: TOP,
		width: PW,
		height: PH,
		...panelStyle,
		opacity: on,
		transform: `translateY(${(1 - on) * 16}px)`
	});
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Points or payments
				</Eyebrow>
			</div>
			<div style={box(LX, left)} />
			<div style={box(RX, right)} />
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={left}>
					{CLOUD.map(([x, y], i) => (
						<circle key={i} cx={LX + PW / 2 + x * 320} cy={TOP + PH / 2 - 20 + y * 320} r={3.2} fill={C.cloudPoint} opacity={0.75 * clamp(left * 1.6 - (i / CLOUD.length) * 0.6)} />
					))}
				</g>
				<g opacity={right}>
					<PaymentGraph t={t} id="rel" scale={300} cx={RX + PW / 2} cy={TOP + PH / 2 - 20} reveal={prog(t, T.relational + 0.1, T.payments + 0.6)} focus={focus} mark={1} />
				</g>
			</svg>
			<div style={{ position: 'absolute', left: LX + 40, top: TOP + PH - 74, width: PW - 80, opacity: left }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 32, color: C.inkBright }}>A cloud of points</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 4 }}>Studies 1–3: shape comes only from distances</div>
			</div>
			<div style={{ position: 'absolute', left: RX + 40, top: TOP + PH - 74, width: PW - 80, opacity: right }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 32, color: C.inkBright }}>A payment graph</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 4 }}>
					an edge is a payment; <span style={{ color: C.rose, opacity: 0.4 + 0.6 * focus }}>a ring returns money to where it started</span>
				</div>
			</div>
			<div style={{ position: 'absolute', left: RX + PW - 150, top: TOP + 24, fontFamily: F.ui, fontSize: 13, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.inkFaint, opacity: right }}>illustration</div>
		</AbsoluteFill>
	);
};
