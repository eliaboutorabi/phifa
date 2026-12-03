/**
 * The checks (results/aml.json and results/aml_lenfree.json, ensembles):
 *
 * Rewired: "The gain comes from real structure: on a graph rewired with the same degrees, it
 * disappears."
 * Attack: "But none of it survives one simple move. When every laundering transfer passes through a
 * fresh intermediary, the gain of topology on laundering that goes round disappears on both
 * benchmarks, and over all laundering, exact cycle counts turn into a loss."
 * NoCap: "Features with no cap on length fail too: an intermediary changes which flows cancel and
 * which go round."
 * Keeps: "What topology keeps on AMLworld, it earns on laundering that does not go round."
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut, enter, lerp } from '../../lib/anim';
import { Scene, scale, DeltaAxis, DeltaMark, RowLabel, Arrowhead } from './kit';
import { T } from './timeline';
import { D, BENCH, Delta, signed } from './data';

/** clean (filled) and changed (open) estimates of one difference, joined by an arrow */
const Dumbbell: React.FC<{ x: (v: number) => number; y: number; a: Delta; b: Delta; color: string; on: number; move: number; id: string }> = ({
	x,
	y,
	a,
	b,
	color,
	on,
	move,
	id
}) => {
	const xb = lerp(x(a.d), x(b.d), move);
	return (
		<g opacity={on}>
			<defs>
				<Arrowhead id={id} color={C.inkDim} size={10} />
			</defs>
			<DeltaMark x={x} y={y - 9} e={a} color={color} whisk={on} opacity={1 - 0.45 * move} r={7} />
			{move > 0 && (
				<>
					{Math.abs(xb - x(a.d)) > 22 && (
						<line x1={x(a.d)} x2={xb + (xb > x(a.d) ? -12 : 12)} y1={y + 2} y2={y + 2} stroke={C.inkDim} strokeWidth={1.4} markerEnd={`url(#${id})`} opacity={move} />
					)}
					<DeltaMark x={x} y={y + 13} e={{ d: lerp(a.d, b.d, move), lo: b.lo, hi: b.hi }} color={color} whisk={move} open r={7} opacity={move} />
				</>
			)}
		</g>
	);
};

// ---- rewired ------------------------------------------------------------------------------------
const xr = scale(-0.04, 0.08, 900, 680);

export const Rewired: React.FC<{ t: number }> = ({ t }) => {
	const a = T.real - 0.4;
	const on = prog(t, a + 0.3, a + 1.1, easeOut);
	const move = prog(t, T.rewired + 0.2, T.rewired + 1.4, easeOut);
	return (
		<Scene t={t} a={a} b={T.move - 0.1} eyebrow="Real structure" title="On a rewired graph, the gain disappears">
			<div style={{ position: 'absolute', left: 260, top: 330, width: 540, fontFamily: F.ui, fontSize: 17, color: C.inkDim, lineHeight: 1.6, ...enter(t, T.rewired - 0.6, 0.8, 8, 4) }}>
				Within each {D.protocol.blockHours}-hour block, receivers are shuffled among the block’s transfers.{' '}
				<span style={{ color: C.inkBright }}>Every degree and flow is kept; every cycle is destroyed.</span>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: on }}>
				<DeltaAxis x={xr} ticks={[-0.04, 0, 0.04, 0.08]} top={350} bottom={640} on={1} label="exact cycles and topology, change in average precision" />
				{BENCH.map(({ name, b }, g) => (
					<g key={name}>
						<text x={1600} y={404 + g * 130} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
							{name.toUpperCase()}
						</text>
						<text x={1600} y={428 + g * 130} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
							real {signed(b.pairs.both.d)}
						</text>
						<text x={1600} y={450 + g * 130} fill={C.inkDim} fontFamily={F.ui} fontSize={15} opacity={move}>
							rewired {signed(b.null.both.d)}
						</text>
						<Dumbbell x={xr} y={420 + g * 130} a={b.pairs.both} b={b.null.both} color={C.blue} on={on} move={move} id={`rw${g}`} />
					</g>
				))}
			</svg>
		</Scene>
	);
};

// ---- the pass-through attack ----------------------------------------------------------------------
const xs = scale(-0.15, 0.4, 820, 760);

const Hop: React.FC<{ x: number; y: number; on: number; mule: number }> = ({ x, y, on, mule }) => {
	const U = [x, y],
		V = [x + 320, y],
		M = [x + 160, y];
	return (
		<g opacity={on}>
			<defs>
				<Arrowhead id="hopArrow" color={C.rose} size={11} />
			</defs>
			{mule < 1 && <line x1={U[0] + 14} x2={V[0] - 16} y1={y} y2={y} stroke={C.rose} strokeWidth={2.4} markerEnd="url(#hopArrow)" opacity={1 - mule} />}
			{mule > 0 && (
				<g opacity={mule}>
					<line x1={U[0] + 14} x2={M[0] - 16} y1={y} y2={y} stroke={C.rose} strokeWidth={2.4} markerEnd="url(#hopArrow)" />
					<line x1={M[0] + 14} x2={V[0] - 16} y1={y} y2={y} stroke={C.rose} strokeWidth={2.4} markerEnd="url(#hopArrow)" />
					<circle cx={M[0]} cy={y - 30 * (1 - mule)} r={10} fill={C.bg1} stroke={C.rose} strokeWidth={2.2} />
					<text x={M[0]} y={y + 40} fill={C.rose} fontFamily={F.ui} fontSize={14} textAnchor="middle">
						a fresh account
					</text>
				</g>
			)}
			{[U, V].map(([cx], i) => (
				<g key={i}>
					<circle cx={cx} cy={y} r={11} fill={C.rose} stroke={C.bg1} strokeWidth={2} />
					<text x={cx} y={y - 22} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						{i === 0 ? 'payer' : 'payee'}
					</text>
				</g>
			))}
		</g>
	);
};

export const Attack: React.FC<{ t: number }> = ({ t }) => {
	const a = T.move - 0.4;
	const hop = prog(t, a + 0.3, a + 1.1, easeOut);
	const mule = prog(t, T.stress + 0.6, T.intermediary + 0.4, easeOut);
	const plot = prog(t, T.intermediary + 0.8, T.intermediary + 1.8, easeOut);
	const cycMove = prog(t, T.intermediary + 3.2, T.intermediary + 4.6, easeOut);
	const exact = prog(t, T.loss - 2.6, T.loss - 1.6, easeOut);
	const exactMove = prog(t, T.loss - 1.0, T.loss + 0.4, easeOut);
	const note = prog(t, T.loss + 0.4, T.loss + 1.2, easeOut);
	const TOP = 560;
	const rows = [
		{ h: 'topology, on laundering that goes round', key: 'cyc', on: plot, move: cycMove, color: C.blue, get: (b: (typeof BENCH)[number]['b']) => [b.strata.cyclic.topo, b.stressStrata.cyclic.topo] },
		{ h: 'exact cycle counts, on all laundering', key: 'exact', on: exact, move: exactMove, color: C.amber, get: (b: (typeof BENCH)[number]['b']) => [b.pairs.cyc, b.stress.cyc] }
	] as const;
	return (
		<Scene t={t} a={a} b={T.noCap - 0.1} eyebrow="One simple move">
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<Hop x={300} y={300} on={hop} mule={mule} />
			</svg>
			<div style={{ position: 'absolute', left: 820, top: 250, width: 860, fontFamily: F.ui, fontSize: 17, color: C.inkDim, lineHeight: 1.6, ...enter(t, T.stress - 0.2, 0.8, 8, 4) }}>
				Every laundering transfer of the test period passes through a fresh account, one minute later, with the same amount. A round trip becomes a four-step
				ring; a ring of five becomes one of ten. The models are those trained on the clean graph.
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<DeltaAxis x={xs} ticks={[-0.1, 0, 0.1, 0.2, 0.3, 0.4]} top={TOP - 50} bottom={TOP + 2 * 150 - 50} on={plot} label="change in average precision · filled: clean · open: after the move" />
				{rows.map((r, k) => (
					<g key={r.key}>
						<text x={260} y={TOP - 14 + k * 150} fill={r.color} fontFamily={F.ui} fontSize={17} opacity={r.on}>
							{r.h}
						</text>
						{BENCH.map(({ name, b }, g) => {
							const [c, s] = r.get(b);
							const y = TOP + 28 + k * 150 + g * 50;
							return (
								<g key={name}>
									<RowLabel x={300} y={y} color={C.inkDim} size={16}>
										<tspan opacity={r.on}>{name}</tspan>
									</RowLabel>
									<Dumbbell x={xs} y={y} a={c} b={s} color={r.color} on={r.on} move={r.move} id={`at${k}${g}`} />
									<text x={1600} y={y + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16} opacity={r.on}>
										{signed(c.d)}
										<tspan opacity={r.move}>
											{' → '}
											<tspan fill={s.hi < 0 ? C.rose : C.inkBright}>{signed(s.d)}</tspan>
										</tspan>
									</text>
								</g>
							);
						})}
					</g>
				))}
			</svg>
			<div style={{ position: 'absolute', left: 260, top: TOP + 2 * 150 + 40, width: 1400, fontFamily: F.ui, fontSize: 15, color: C.inkFaint, opacity: note }}>
				Exact cycles still gain {signed(D.tx.stressStrata.cyclic.cyc.d)} on TransXion’s laundering that goes round: its round trips become four-step rings, which they still
				count.
			</div>
		</Scene>
	);
};

// ---- no cap on length, still not robust -------------------------------------------------------------
const xc = scale(0, 1, 1060, 560);

export const NoCap: React.FC<{ t: number }> = ({ t }) => {
	const a = T.noCap - 0.4;
	const cancel = prog(t, a + 0.4, a + 1.2, easeOut);
	const round = prog(t, T.cancel - 0.6, T.cancel + 0.4, easeOut);
	const share = prog(t, T.noCap + 1.4, T.noCap + 2.4, easeOut);
	const move = prog(t, T.cancel + 0.6, T.cancel + 1.8, easeOut);
	// a round trip (left) and the same round trip with an intermediary in each leg (right)
	const A = [330, 560],
		B = [570, 560];
	const SQ = [
		[340, 760],
		[460, 700],
		[580, 760],
		[460, 820]
	];
	return (
		<Scene t={t} a={a} b={T.keeps - 0.1} eyebrow="No cap on length is not enough" title="An intermediary changes what cancels and what goes round">
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<defs>
					<Arrowhead id="ncRose" color={C.rose} size={10} />
					<Arrowhead id="ncViolet" color={C.violet} size={10} />
				</defs>
				<g opacity={cancel}>
					<path d={`M ${A[0] + 14} ${A[1] - 8} Q ${(A[0] + B[0]) / 2} ${A[1] - 54} ${B[0] - 16} ${B[1] - 10}`} fill="none" stroke={C.rose} strokeWidth={2.2} markerEnd="url(#ncRose)" />
					<path d={`M ${B[0] - 14} ${B[1] + 8} Q ${(A[0] + B[0]) / 2} ${A[1] + 54} ${A[0] + 16} ${A[1] + 10}`} fill="none" stroke={C.rose} strokeWidth={2.2} markerEnd="url(#ncRose)" />
					{[A, B].map(([cx, cy], i) => (
						<circle key={i} cx={cx} cy={cy} r={10} fill={C.rose} stroke={C.bg1} strokeWidth={2} />
					))}
					<text x={(A[0] + B[0]) / 2} y={A[1] + 92} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						a round trip: the two transfers cancel in the net flow
					</text>
				</g>
				<g opacity={round}>
					{SQ.map((p, i) => {
						const q = SQ[(i + 1) % 4];
						const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
						const ux = (q[0] - p[0]) / len,
							uy = (q[1] - p[1]) / len;
						return <line key={i} x1={p[0] + ux * 13} y1={p[1] + uy * 13} x2={q[0] - ux * 15} y2={q[1] - uy * 15} stroke={C.violet} strokeWidth={2.4} markerEnd="url(#ncViolet)" />;
					})}
					{SQ.map(([cx, cy], i) => (
						<circle key={i} cx={cx} cy={cy} r={10} fill={i % 2 === 0 ? C.rose : C.bg1} stroke={i % 2 === 0 ? C.bg1 : C.rose} strokeWidth={2.2} />
					))}
					<text x={460} y={872} fill={C.violet} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						with an intermediary in each leg, the flow goes round
					</text>
				</g>
				{/* median circulating share of laundering that goes round */}
				<g opacity={share}>
					<text x={860} y={470} fill={C.inkBright} fontFamily={F.ui} fontSize={17}>
						Share of the flow that goes round, laundering on a cycle (median)
					</text>
					{[0, 0.25, 0.5, 0.75, 1].map((v) => (
						<g key={v}>
							<line x1={xc(v)} x2={xc(v)} y1={500} y2={680} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={xc(v)} y={704} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
								{v.toFixed(2)}
							</text>
						</g>
					))}
					{BENCH.map(({ name, b }, g) => {
						const y = 550 + g * 80;
						const c = b.lenfree.circCyc;
						const xm = lerp(xc(c.clean), xc(c.stressed), move);
						return (
							<g key={name}>
								<text x={860} y={y + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
									{name}
								</text>
								<line x1={xc(c.clean)} x2={xm} y1={y} y2={y} stroke={C.violet} strokeWidth={2} opacity={0.6} />
								<circle cx={xc(c.clean)} cy={y} r={7} fill={C.violet} opacity={1 - 0.4 * move} />
								{move > 0 && <circle cx={xm} cy={y} r={8} fill={C.bg1} stroke={C.violet} strokeWidth={2.4} />}
								<text x={xc(1) + 30} y={y + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
									{c.clean.toFixed(2)}
									<tspan opacity={move}>
										{' → '}
										<tspan fill={C.inkBright}>{c.stressed.toFixed(2)}</tspan>
									</tspan>
								</text>
							</g>
						);
					})}
				</g>
			</svg>
			<div style={{ position: 'absolute', left: 860, top: 760, width: 860, fontFamily: F.ui, fontSize: 16, color: C.inkDim, lineHeight: 1.6, opacity: move }}>
				Models trained on the clean graph misread the change. Under the move, the Hodge shares alone change average precision by{' '}
				<span style={{ color: C.rose }}>{signed(D.tx.lenfree.stress.hodge.d)}</span> on TransXion and{' '}
				<span style={{ color: C.inkBright }}>{signed(D.aml.lenfree.stress.hodge.d)}</span> on AMLworld.
			</div>
		</Scene>
	);
};

// ---- what AMLworld keeps ------------------------------------------------------------------------------
const xk = scale(-0.04, 0.06, 900, 700);

export const Keeps: React.FC<{ t: number }> = ({ t }) => {
	const a = T.keeps - 0.4;
	const rows = [
		{ l: 'all laundering', e: D.aml.stress.topo, at: T.keeps + 0.2, open: false, col: C.inkBright },
		{ l: 'laundering that goes round', e: D.aml.stressStrata.cyclic.topo, at: T.keeps + 1.6, open: false, col: C.ink },
		{ l: 'laundering that does not', e: D.aml.stressStrata.acyclic.topo, at: T.notRound - 0.6, open: true, col: C.ink }
	];
	const why = prog(t, T.notRound + 0.6, T.notRound + 1.6, easeOut);
	const L = D.aml.lenfree.stressLen;
	return (
		<Scene
			t={t}
			a={a}
			b={T.so - 0.1}
			eyebrow="What topology keeps on AMLworld"
			title="Earned on laundering that does not go round"
			sub="AMLworld after the move: the no-cap block over degrees and flows, ensembles"
		>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<DeltaAxis x={xk} ticks={[-0.04, -0.02, 0, 0.02, 0.04, 0.06]} top={360} bottom={640} on={prog(t, a + 0.3, a + 1.0)} />
				{rows.map((r, k) => {
					const on = prog(t, r.at - 0.4, r.at + 0.5, easeOut);
					const y = 420 + k * 80;
					return (
						<g key={r.l} opacity={on}>
							<RowLabel x={260} y={y} color={r.col}>
								{r.l}
							</RowLabel>
							<DeltaMark x={xk} y={y} e={r.e} color={C.blue} whisk={on} open={r.open} r={9} valueX={1640} />
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: 260, top: 740, width: 1400, fontFamily: F.ui, fontSize: 17, color: C.inkDim, lineHeight: 1.6, opacity: why }}>
				It comes from component size and return distance ({signed(L.d)}; {signed(L.lo)} to {signed(L.hi)}), which let the trees tell a normal transfer on a large
				cycle from a small laundering ring: in the paper’s reading, knowledge of the normal background, which the move leaves alone.
			</div>
		</Scene>
	);
};
