/**
 * "Then the benchmarks. Degrees carry most of the signal: on TransXion, the transfer and its
 * accounts' counts already match the best published graph neural network."
 *
 * Test average precision of single gradient-boosted models (results/aml.json, ladder): the transfer's
 * own fields, then with its accounts' degrees. The line is the best graph neural network Chen et al.
 * (2026) report under the same temporal split (Multi-PNA), as the paper quotes it.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut } from '../../lib/anim';
import { Cite } from '../../components/ui';
import { REF } from '../../refs';
import { Scene } from './kit';
import { T } from './timeline';
import { D, BENCH } from './data';

const X0 = 700,
	XW = 900,
	MAX = 0.6,
	TOP = 400,
	BH = 30,
	GROUP = 190;
const x = (v: number) => X0 + (v / MAX) * XW;

export const Degrees: React.FC<{ t: number }> = ({ t }) => {
	const a = T.bench - 0.4;
	const axis = prog(t, a + 0.3, a + 1.1, easeOut);
	const raw = prog(t, T.degrees - 0.6, T.degrees + 0.4, easeOut);
	const deg = prog(t, T.degrees + 1.0, T.degrees + 2.2, easeOut);
	const pna = prog(t, T.match - 0.8, T.match + 0.2, easeOut);
	const bottom = TOP + 2 * GROUP - 40;
	return (
		<Scene
			t={t}
			a={a}
			b={T.single - 0.1}
			eyebrow="Then the benchmarks"
			title="Degrees carry most of the signal"
			sub="test average precision · gradient-boosted trees (LightGBM), one model per set of features"
		>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<g opacity={axis}>
					{[0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6].map((v) => (
						<g key={v}>
							<line x1={x(v)} x2={x(v)} y1={TOP - 40} y2={bottom} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
							<text x={x(v)} y={bottom + 26} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
								{v.toFixed(1)}
							</text>
						</g>
					))}
					<text x={x(MAX / 2)} y={bottom + 54} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
						average precision
					</text>
				</g>
				{BENCH.map(({ name, b }, g) => {
					const y0 = TOP + g * GROUP;
					const rows = [
						{ l: 'the transfer alone', sub: 'amount, currency, payment format, hour and weekday', v: b.single.raw, u: raw, col: C.inkFaint },
						{ l: '+ its accounts’ counts', sub: 'payer’s and payee’s degrees, counterparties and volume', v: b.single.deg, u: deg, col: C.gold }
					];
					return (
						<g key={name} opacity={axis}>
							<text x={260} y={y0 - 24} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
								{name.toUpperCase()}
							</text>
							{rows.map((r, k) => {
								const y = y0 + k * 62;
								return (
									<g key={r.l} opacity={r.u}>
										<text x={260} y={y + 14} fill={C.ink} fontFamily={F.ui} fontSize={18}>
											{r.l}
										</text>
										<text x={260} y={y + 36} fill={C.inkFaint} fontFamily={F.ui} fontSize={14}>
											{r.sub}
										</text>
										<rect x={x(0)} y={y} width={Math.max(2, (x(r.v) - x(0)) * r.u)} height={BH} rx={3} fill={r.col} opacity={0.85} />
										<text x={x(r.v * r.u) + 14} y={y + 22} fill={C.inkBright} fontFamily={F.elegant} fontWeight={600} fontSize={26}>
											{r.v.toFixed(3)}
										</text>
									</g>
								);
							})}
						</g>
					);
				})}
				{/* the best published graph neural network, TransXion */}
				<g opacity={pna}>
					<line x1={x(D.multiPnaAP)} x2={x(D.multiPnaAP)} y1={TOP - 40} y2={TOP + 110} stroke={C.violet} strokeWidth={2} strokeDasharray="5 5" />
					<text x={x(D.multiPnaAP) - 12} y={TOP - 50} fill={C.violet} fontFamily={F.ui} fontSize={15} textAnchor="end">
						best published graph neural network (Multi-PNA): {D.multiPnaAP.toFixed(3)}
					</text>
				</g>
			</svg>
			<Cite size={14} style={{ position: 'absolute', left: 260, top: bottom + 92, opacity: pna }}>
				{REF.chen2026}, same temporal split · {REF.ke2017}
			</Cite>
		</Scene>
	);
};
