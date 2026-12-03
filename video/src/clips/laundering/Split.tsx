/**
 * "But the average hides a split. A third of TransXion's laundering goes round, and one transfer in
 * thirteen of AMLworld's. On that laundering, average precision rises by a tenth on TransXion, and by
 * a fifth on AMLworld. On TransXion, the rest pays for it: normal transfers that go round become false
 * alarms."
 *
 * Strata (results/aml.json, ens.strata): laundering of the test period whose payer and payee lie on a
 * common directed cycle of the window graph, and the rest, each scored against all normal transfers.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut, enter } from '../../lib/anim';
import { Scene, scale, DeltaAxis, DeltaMark, RowLabel } from './kit';
import { T } from './timeline';
import { BENCH, fmt, pct } from './data';

const BX = 560,
	BW = 900,
	BY = 290,
	BH = 34,
	BG = 84;
const x = scale(-0.1, 0.4, 820, 700);
const TOPF = 600,
	RY = 50,
	GAP = 124;

export const Split: React.FC<{ t: number }> = ({ t }) => {
	const a = T.split - 0.4;
	const bars = (g: number) => prog(t, (g === 0 ? T.third : T.thirteen) - 0.8, (g === 0 ? T.third : T.thirteen) + 0.4, easeOut);
	const forest = prog(t, T.gainCyc - 0.4, T.gainCyc + 0.6, easeOut);
	const cyc = (g: number) => prog(t, (g === 0 ? T.tenth : T.fifth) - 0.6, (g === 0 ? T.tenth : T.fifth) + 0.4, easeOut);
	const rest = prog(t, T.rest - 0.3, T.rest + 0.6, easeOut);
	const alarms = prog(t, T.alarms - 1.6, T.alarms - 0.6, easeOut);
	return (
		<Scene t={t} a={a} b={T.roundTrip - 0.1} eyebrow="The average hides a split">
			{/* how much laundering goes round */}
			<div style={{ position: 'absolute', left: 260, top: 210, fontFamily: F.ui, fontSize: 17, color: C.inkDim, ...enter(t, a + 0.3, 0.7, 6, 3) }}>
				Laundering transfers of the test period whose payer and payee lie on a directed cycle
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{BENCH.map(({ name, b }, g) => {
					const y = BY + g * BG;
					const u = bars(g);
					const s = b.share.laundering;
					return (
						<g key={name} opacity={u}>
							<text x={260} y={y + 23} fill={C.ink} fontFamily={F.ui} fontSize={18}>
								{name}
							</text>
							<rect x={BX} y={y} width={BW} height={BH} rx={4} fill={C.bg3} stroke={C.lineFaint} />
							<rect x={BX} y={y} width={BW * s * u} height={BH} rx={4} fill={C.rose} opacity={0.85} />
							<text x={BX + BW * s + 14} y={y + 24} fill={C.rose} fontFamily={F.elegant} fontWeight={600} fontSize={28}>
								{pct(s)}
							</text>
							<text x={BX + BW + 20} y={y + 15} fill={C.inkDim} fontFamily={F.ui} fontSize={15}>
								{fmt(b.strata.cyclic.n)} of {fmt(b.testPos)} go round
							</text>
							<text x={BX + BW + 20} y={y + 35} fill={C.inkFaint} fontFamily={F.ui} fontSize={14}>
								normal transfers: {pct(b.share.normal, 2)}
							</text>
						</g>
					);
				})}

				{/* what topology adds on each part */}
				<g opacity={forest}>
					<text x={260} y={TOPF - 64} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={36}>
						What topology adds, on each part
					</text>
					<DeltaAxis x={x} ticks={[-0.1, 0, 0.1, 0.2, 0.3, 0.4]} top={TOPF - 30} bottom={TOPF + GAP + RY + 26} on={1} label="change in average precision (ensembles, no-cap topology over degrees and flows)" />
				</g>
				{BENCH.map(({ name, b }, g) => {
					const y0 = TOPF + g * GAP;
					const c = b.strata.cyclic,
						r = b.strata.acyclic;
					return (
						<g key={name} opacity={forest}>
							<text x={260} y={y0 + 6} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
								{name.toUpperCase()}
							</text>
							<RowLabel x={420} y={y0}>
								goes round
							</RowLabel>
							<DeltaMark x={x} y={y0} e={c.topo} color={C.blue} whisk={cyc(g)} opacity={cyc(g)} r={9} />
							<text x={1600} y={y0 + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16} opacity={cyc(g)}>
								AP {c.base.toFixed(2)} → <tspan fill={C.inkBright}>{(c.base + c.topo.d).toFixed(2)}</tspan>
							</text>
							<RowLabel x={420} y={y0 + RY} color={C.inkDim}>
								the rest
							</RowLabel>
							<DeltaMark x={x} y={y0 + RY} e={r.topo} color={C.blue} whisk={rest} opacity={rest} open r={8} />
							<text x={1600} y={y0 + RY + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16} opacity={rest}>
								AP {r.base.toFixed(2)} → <tspan fill={g === 0 ? C.rose : C.inkBright}>{(r.base + r.topo.d).toFixed(2)}</tspan>
							</text>
						</g>
					);
				})}
			</svg>
			<div style={{ position: 'absolute', left: 820, top: TOPF + GAP + RY + 112, width: 900, fontFamily: F.body, fontStyle: 'italic', fontSize: 22, color: C.inkDim, opacity: alarms }}>
				On TransXion, normal transfers that go round become false alarms.
			</div>
		</Scene>
	);
};
