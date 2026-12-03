/**
 * "Single models disagree by as much as the effect, so we compare ensembles, with intervals that
 * resample whole laundering schemes. On average, topology adds a few points of average precision.
 * The intervals include zero on TransXion, and exclude it on AMLworld."
 *
 * Left, then gone: on AMLworld the gain from exact cycles changes sign with the hyper-parameters of a
 * single model (results/aml.json, pairs and hp_B_pairs). Then the headline: bagged ensembles of four
 * negative samples times three seeds, the change in test average precision over the base (degrees and
 * flows) with 95% intervals from a cluster bootstrap that resamples laundering schemes.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Scene, scale, DeltaAxis, DeltaMark, RowLabel } from './kit';
import { T } from './timeline';
import { D, BENCH, fmt } from './data';

// part A: single models
const xa = scale(-0.1, 0.1, 380, 500);
// part B: the ensembles
const xb = scale(-0.04, 0.08, 820, 740);
const TOPB = 430,
	RY = 56,
	GAP = 190;

export const Average: React.FC<{ t: number }> = ({ t }) => {
	const a = T.single - 0.4;
	const partA = 1 - prog(t, T.average - 0.9, T.average - 0.3, ease);
	const single = prog(t, T.single + 0.2, T.single + 1.2, easeOut);
	const ens = prog(t, T.ensembles - 0.4, T.ensembles + 0.6, easeOut);
	const schemes = prog(t, T.schemes - 0.8, T.schemes + 0.2, easeOut);
	const partB = prog(t, T.average - 0.3, T.average + 0.6, easeOut);
	const whisk = prog(t, T.average + 1.4, T.average + 2.4, easeOut);
	const inc = prog(t, T.intervals - 0.2, T.intervals + 0.6);
	const exc = prog(t, T.exclude - 0.3, T.exclude + 0.5);
	const s = D.aml.singleCyc;
	return (
		<Scene t={t} a={a} b={T.split - 0.1} eyebrow="Ensembles and the average">
			{partA > 0 && (
				<>
					<div style={{ position: 'absolute', left: 260, top: 320, width: 640, opacity: partA * single }}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>Single models disagree</div>
						<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 10, lineHeight: 1.5 }}>
							AMLworld: what exact cycles add to one model, under two sets of hyper-parameters
						</div>
					</div>
					<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: partA * single }}>
						<DeltaAxis x={xa} ticks={[-0.1, -0.05, 0, 0.05, 0.1]} top={510} bottom={710} on={1} />
						{(
							[
								['settings A', 'learning rate 0.1, 63 leaves', s.A],
								['settings B', 'learning rate 0.05, 31 leaves', s.B]
							] as const
						).map(([l, sub, e], k) => (
							<g key={l}>
								<RowLabel x={130} y={570 + k * 80} sub={sub}>
									{l}
								</RowLabel>
								<DeltaMark x={xa} y={570 + k * 80} e={e} color={C.amber} whisk={single} />
							</g>
						))}
					</svg>
					<div style={{ position: 'absolute', left: 1040, top: 320, width: 640, opacity: partA * ens }}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>So we compare ensembles</div>
						<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 10, lineHeight: 1.5 }}>
							for each set of features, {D.aml.reps} negative samples × {D.aml.seeds} seeds, averaged
						</div>
					</div>
					<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: partA * ens }}>
						{Array.from({ length: D.aml.reps * D.aml.seeds }, (_, i) => {
							const r = i % D.aml.reps,
								k = Math.floor(i / D.aml.reps);
							const on = prog(t, T.ensembles - 0.3 + i * 0.06, T.ensembles + 0.2 + i * 0.06, easeOut);
							return <circle key={i} cx={1060 + r * 56} cy={510 + k * 50} r={13} fill={C.goldSoft} stroke={C.gold} strokeWidth={1.6} opacity={on} />;
						})}
						<path d={`M 1300 490 L 1330 490 L 1330 630 L 1300 630`} fill="none" stroke={C.gold} strokeOpacity={0.6} />
						<line x1={1330} x2={1370} y1={560} y2={560} stroke={C.gold} strokeOpacity={0.6} />
						<circle cx={1396} cy={560} r={20} fill={C.gold} opacity={0.9} />
						<text x={1430} y={566} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
							one score per transfer
						</text>
					</svg>
					<div style={{ position: 'absolute', left: 1040, top: 680, width: 640, fontFamily: F.ui, fontSize: 17, color: C.inkDim, lineHeight: 1.55, opacity: partA * schemes }}>
						Intervals resample whole laundering schemes, the connected groups of laundering transfers:{' '}
						<span style={{ color: C.inkBright }}>{fmt(D.tx.schemes)}</span> in TransXion’s test period, <span style={{ color: C.inkBright }}>{fmt(D.aml.schemes)}</span> in
						AMLworld’s.
					</div>
				</>
			)}

			{partB > 0 && (
				<>
					<div style={{ position: 'absolute', left: 260, top: 200, width: 1400, opacity: partB }}>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.inkBright }}>On average: a few points</div>
						<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10 }}>
							ensembles, change in test average precision over degrees and flows (alone: {D.tx.base.ap.toFixed(3)} on TransXion, {D.aml.base.ap.toFixed(3)} on AMLworld)
						</div>
					</div>
					<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: partB }}>
						<DeltaAxis x={xb} ticks={[-0.04, 0, 0.04, 0.08]} top={TOPB - 60} bottom={TOPB + GAP + RY + 40} on={1} />
						{BENCH.map(({ name, b }, g) => {
							const y0 = TOPB + g * GAP;
							const hl = g === 0 ? inc : exc;
							return (
								<g key={name}>
									<text x={260} y={y0 - 30} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
										{name.toUpperCase()}
									</text>
									<RowLabel x={260} y={y0} color={C.inkDim}>
										+ exact cycle counts
									</RowLabel>
									<DeltaMark x={xb} y={y0} e={b.pairs.cyc} color={C.amber} whisk={whisk} valueX={1600} opacity={1 - 0.45 * Math.max(inc, exc)} />
									<RowLabel x={260} y={y0 + RY}>
										+ topology, no cap on length
									</RowLabel>
									<DeltaMark x={xb} y={y0 + RY} e={b.pairs.topo} color={C.blue} whisk={whisk} valueX={1600} r={9} />
									<g opacity={hl}>
										<rect x={xb(b.pairs.topo.lo) - 10} y={y0 + RY - 20} width={xb(b.pairs.topo.hi) - xb(b.pairs.topo.lo) + 20} height={40} rx={20} fill="none" stroke={g === 0 ? C.inkDim : C.blue} strokeWidth={1.4} />
										<text x={xb(b.pairs.topo.hi) + 22} y={y0 + RY + 34} fill={g === 0 ? C.inkDim : C.blue} fontFamily={F.ui} fontSize={15}>
											{g === 0 ? 'includes zero' : 'excludes zero'}
										</text>
									</g>
								</g>
							);
						})}
					</svg>
					<div style={{ position: 'absolute', left: 260, top: TOPB + GAP + RY + 120, fontFamily: F.ui, fontSize: 15, color: C.inkFaint, ...enter(t, T.average + 1.4, 0.8, 6, 3) }}>
						95% intervals: cluster bootstrap over laundering schemes, with time buckets of normal transfers
					</div>
				</>
			)}
		</Scene>
	);
};
