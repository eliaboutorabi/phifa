/**
 * "Much of the gain is the simplest cycle there is, a round trip between two accounts, which one
 * pairwise feature sees. On TransXion that is most of it. AMLworld plants longer rings, and there
 * topology adds beyond round trips, degrees and flows, more through its components than through the
 * Hodge decomposition."
 *
 * Return distances of cyclic laundering (results/aml.json, cyclic_return_distance); on TransXion's
 * cyclic laundering, the gain split into what the reverse-transfer feature recovers and what topology
 * adds on top of it (pair_strata); on AMLworld, what topology adds beyond the reverse transfer over
 * all laundering (pair_pairs), and the no-cap block built up from its parts (results/aml_lenfree.json).
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut, enter } from '../../lib/anim';
import { panelStyle } from '../../components/ui';
import { Scene, Arrowhead, scale } from './kit';
import { T } from './timeline';
import { D, BENCH, fmt, signed } from './data';

const LX = 170,
	RX = 900;

const RoundTripGlyph: React.FC<{ x: number; y: number; on: number }> = ({ x, y, on }) => {
	const A = [x, y],
		B = [x + 220, y];
	return (
		<g opacity={on}>
			<defs>
				<Arrowhead id="rtArrow" color={C.rose} size={11} />
			</defs>
			<path d={`M ${A[0] + 14} ${y - 8} Q ${x + 110} ${y - 58} ${B[0] - 16} ${y - 10}`} fill="none" stroke={C.rose} strokeWidth={2.4} markerEnd="url(#rtArrow)" />
			<path d={`M ${B[0] - 14} ${y + 8} Q ${x + 110} ${y + 58} ${A[0] + 16} ${y + 10}`} fill="none" stroke={C.rose} strokeWidth={2.4} markerEnd="url(#rtArrow)" />
			{[A, B].map(([cx, cy], i) => (
				<circle key={i} cx={cx} cy={cy} r={11} fill={C.rose} stroke={C.bg1} strokeWidth={2} />
			))}
		</g>
	);
};

const RET = [
	{ k: 'two', l: 'two steps: a round trip', c: C.rose },
	{ k: 'threeToFive', l: 'three to five', c: C.amber },
	{ k: 'sixPlus', l: 'six or more', c: C.violet }
] as const;

export const RoundTrips: React.FC<{ t: number }> = ({ t }) => {
	const a = T.roundTrip - 0.4;
	const glyph = prog(t, T.roundTrip + 1.4, T.roundTrip + 2.4, easeOut);
	const pair = prog(t, T.pairwise - 0.4, T.pairwise + 0.6, easeOut);
	const ret = prog(t, T.roundTrip + 3.0, T.roundTrip + 4.2, easeOut);
	const tx = prog(t, T.most - 0.6, T.most + 0.5, easeOut);
	const txRest = prog(t, T.most + 1.2, T.most + 2.2, easeOut);
	const longer = prog(t, T.longer - 0.3, T.longer + 0.6, easeOut);
	const aml = prog(t, T.beyond - 0.8, T.beyond + 0.4, easeOut);
	const parts = (k: number) => prog(t, T.viaComponents - 1.2 + 0.7 * k, T.viaComponents - 0.4 + 0.7 * k, easeOut);

	// TransXion: the gain on cyclic laundering, split
	const P = D.tx.pair,
		cycGain = D.tx.strata.cyclic.topo.d;
	const xt = scale(0, 0.16, RX + 40, 640);
	// AMLworld: the no-cap block built up
	const L = D.aml.lenfree.clean;
	const xa = scale(0, 0.03, RX + 330, 380);
	const build = [
		{ l: 'Hodge shares alone', v: L.hodge.d, c: C.violet },
		{ l: '+ same component', v: L.hodgeScc.d, c: C.teal },
		{ l: '+ component size, return distance', v: L.topo.d, c: C.blue }
	];
	return (
		<Scene t={t} a={a} b={T.real - 0.1} eyebrow="The simplest cycle">
			{/* left: round trips and how far laundering goes before it returns */}
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<RoundTripGlyph x={LX + 40} y={330} on={glyph} />
				<text x={LX + 300} y={322} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={30} opacity={glyph}>
					a round trip
				</text>
				<text x={LX + 300} y={348} fill={C.inkDim} fontFamily={F.ui} fontSize={15} opacity={glyph}>
					between two accounts
				</text>
			</svg>
			<div style={{ position: 'absolute', left: LX, top: 420, width: 620, fontFamily: F.ui, fontSize: 17, color: C.inkDim, lineHeight: 1.5, opacity: pair }}>
				One pairwise feature sees it, the reverse transfer: <span style={{ color: C.inkBright }}>did the payee pay the payer back in the window?</span>
			</div>
			<div style={{ position: 'absolute', left: LX, top: 540, fontFamily: F.ui, fontSize: 15, letterSpacing: '0.12em', color: C.gold, opacity: ret }}>
				STEPS BEFORE THE MONEY RETURNS
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: ret }}>
				{BENCH.map(({ name, b }, g) => {
					const y = 600 + g * 110;
					const W = 600;
					let acc = 0;
					return (
						<g key={name}>
							<text x={LX} y={y - 10} fill={C.ink} fontFamily={F.ui} fontSize={17}>
								{name} · {fmt(b.returns.n)} laundering transfers that go round
							</text>
							{RET.map((r) => {
								const v = b.returns[r.k] / b.returns.n;
								const x0 = LX + acc * W;
								acc += v;
								const hl = g === 1 && r.k !== 'two' ? 0.55 + 0.45 * longer : 1;
								return v > 0 ? (
									<g key={r.k} opacity={hl}>
										<rect x={x0} y={y} width={Math.max(2, v * W - 2)} height={30} rx={3} fill={r.c} opacity={0.85} />
										{v * W > 34 && (
											<text x={x0 + 10} y={y + 21} fill={C.bg0} fontFamily={F.ui} fontWeight={600} fontSize={14}>
												{b.returns[r.k]}
											</text>
										)}
									</g>
								) : null;
							})}
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: LX, top: 830, display: 'flex', gap: 26, fontFamily: F.ui, fontSize: 14, color: C.inkDim, opacity: ret }}>
				{RET.map((r) => (
					<div key={r.k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span style={{ width: 14, height: 14, borderRadius: 3, background: r.c, opacity: 0.85 }} />
						{r.l}
					</div>
				))}
			</div>

			{/* right, top: TransXion */}
			<div style={{ position: 'absolute', left: RX, top: 250, width: 850, height: 270, ...panelStyle, opacity: tx, transform: `translateY(${(1 - tx) * 12}px)` }}>
				<div style={{ position: 'absolute', left: 40, top: 26, fontFamily: F.ui, fontSize: 15, letterSpacing: '0.12em', color: C.gold }}>TRANSXION · LAUNDERING THAT GOES ROUND</div>
				<div style={{ position: 'absolute', left: 40, top: 56, fontFamily: F.ui, fontSize: 16, color: C.inkDim }}>
					topology’s gain of {signed(cycGain)} in average precision, and how much of it the reverse transfer recovers alone
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: tx }}>
				<rect x={xt(0)} y={370} width={(xt(P.cycFlowPair.d) - xt(0)) * tx} height={40} rx={3} fill={C.rose} opacity={0.85} />
				<rect x={xt(P.cycFlowPair.d) + 2} y={370} width={(xt(cycGain) - xt(P.cycFlowPair.d) - 2) * txRest} height={40} rx={3} fill={C.blue} opacity={0.55} />
				<line x1={xt(cycGain)} x2={xt(cycGain)} y1={356} y2={424} stroke={C.inkBright} strokeWidth={1.4} opacity={txRest} />
				<text x={xt(0)} y={448} fill={C.rose} fontFamily={F.ui} fontSize={15}>
					the reverse transfer: {signed(P.cycFlowPair.d)}, {Math.round((100 * P.cycFlowPair.d) / cycGain)}% of it
				</text>
				<text x={xt(cycGain) + 12} y={396} fill={C.inkDim} fontFamily={F.ui} fontSize={15} opacity={txRest}>
					topology on top: {signed(P.cycPairTopo.d)} ({signed(P.cycPairTopo.lo)} to {signed(P.cycPairTopo.hi)})
				</text>
				<text x={xt(0)} y={490} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} opacity={txRest}>
					ensembles over degrees and flows · 95% intervals over laundering schemes
				</text>
			</svg>

			{/* right, bottom: AMLworld */}
			<div style={{ position: 'absolute', left: RX, top: 560, width: 850, height: 330, ...panelStyle, opacity: aml, transform: `translateY(${(1 - aml) * 12}px)` }}>
				<div style={{ position: 'absolute', left: 40, top: 26, fontFamily: F.ui, fontSize: 15, letterSpacing: '0.12em', color: C.gold }}>AMLWORLD · ALL LAUNDERING</div>
				<div style={{ position: 'absolute', left: 40, top: 56, fontFamily: F.ui, fontSize: 16, color: C.inkDim, lineHeight: 1.5 }}>
					beyond degrees, flows and the reverse transfer, topology adds{' '}
					<span style={{ color: C.inkBright }}>
						{signed(D.aml.pair.pairTopo.d)} ({signed(D.aml.pair.pairTopo.lo)} to {signed(D.aml.pair.pairTopo.hi)})
					</span>
				</div>
				<div style={{ position: 'absolute', left: 40, top: 112, fontFamily: F.ui, fontSize: 14, color: C.inkFaint, ...enter(t, T.viaComponents - 1.4, 0.6, 6, 3) }}>
					the no-cap block over degrees and flows, built up from its parts
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: aml }}>
				{build.map((r, k) => {
					const y = 712 + k * 50;
					const u = parts(k);
					return (
						<g key={r.l} opacity={u}>
							<text x={RX + 40} y={y + 20} fill={C.ink} fontFamily={F.ui} fontSize={16}>
								{r.l}
							</text>
							<rect x={xa(0)} y={y} width={Math.max(2, (xa(r.v) - xa(0)) * u)} height={28} rx={3} fill={r.c} opacity={0.8} />
							<text x={xa(r.v) + 12} y={y + 20} fill={C.inkBright} fontFamily={F.ui} fontSize={16}>
								{signed(r.v)}
							</text>
						</g>
					);
				})}
			</svg>
		</Scene>
	);
};
