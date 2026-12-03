/**
 * "We test it on the two public benchmarks that label laundering transfer by transfer: TransXion,
 * with three million transfers, and IBM's AMLworld, with five million. Both are synthetic."
 * (results/aml.json; AMLworld's HI-Small release, stopped on 11 September 2022 as in the paper)
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut, enter } from '../../lib/anim';
import { Cite, panelStyle } from '../../components/ui';
import { REF } from '../../refs';
import { Scene } from './kit';
import { T } from './timeline';
import { D, fmt } from './data';

const day = (s: string) => {
	const [y, m, d] = s.slice(0, 10).split('-').map(Number);
	return `${d} ${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1]} ${y}`;
};

const CARDS = [
	{
		name: 'TransXion',
		what: 'real illicit subgraphs edited into a simulated population of persons and merchants',
		b: D.tx,
		cite: REF.chen2026,
		at: T.transxion
	},
	{
		name: 'AMLworld',
		what: 'IBM’s simulator of a financial ecosystem, HI-Small release',
		b: D.aml,
		cite: REF.altman2023,
		at: T.amlworld
	}
];

const W = 660,
	H = 430,
	TOP = 270,
	GAP = 80,
	X0 = (1920 - 2 * W - GAP) / 2;

export const Benchmarks: React.FC<{ t: number }> = ({ t }) => {
	const a = T.data - 0.4;
	const synth = prog(t, T.synthetic - 0.3, T.synthetic + 0.6, easeOut);
	return (
		<Scene t={t} a={a} b={T.chance - 0.1} eyebrow="Study 5 · two public benchmarks">
			{CARDS.map((c, i) => {
				const on = prog(t, c.at - 0.6, c.at + 0.4, easeOut);
				const stats = [
					[fmt(c.b.n), 'transfers', C.inkBright],
					[fmt(c.b.acc), 'accounts', C.inkBright],
					[fmt(c.b.pos), 'labelled laundering', C.rose]
				] as const;
				return (
					<div key={c.name} style={{ position: 'absolute', left: X0 + i * (W + GAP), top: TOP, width: W, height: H, ...panelStyle, opacity: on, transform: `translateY(${(1 - on) * 16}px)` }}>
						<div style={{ position: 'absolute', left: 44, top: 36, right: 40 }}>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 54, color: C.inkBright, lineHeight: 1 }}>{c.name}</div>
							<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 12, lineHeight: 1.45, maxWidth: 520, minHeight: 46 }}>{c.what}</div>
							<div style={{ display: 'flex', gap: 46, marginTop: 40 }}>
								{stats.map(([v, l, col], k) => (
									<div key={l} style={{ ...enter(t, c.at - 0.2 + 0.25 * k, 0.7, 10, 4) }}>
										<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 46, lineHeight: 1, color: col }}>{v}</div>
										<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 8 }}>{l}</div>
									</div>
								))}
							</div>
							<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkFaint, marginTop: 34, lineHeight: 1.55 }}>
								{day(c.b.first)} to {day(c.b.last)}
								<br />
								test period: the last 20% in time, {fmt(c.b.testPos)} laundering transfers
							</div>
						</div>
						<Cite size={14} style={{ position: 'absolute', left: 44, bottom: 26 }}>
							{c.cite}
						</Cite>
					</div>
				);
			})}
			<div
				style={{
					position: 'absolute',
					top: TOP + H + 50,
					width: '100%',
					textAlign: 'center',
					fontFamily: F.body,
					fontStyle: 'italic',
					fontSize: 28,
					color: C.inkDim,
					opacity: synth,
					transform: `translateY(${(1 - synth) * 10}px)`
				}}
			>
				Both synthetic: a generator plants the laundering, and labels every transfer.
			</div>
		</Scene>
	);
};
