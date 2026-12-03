/**
 * "We test it in five studies, each against a null model that keeps what simpler statistics
 * already know. In four, it adds nothing new. In the fifth…" Five study cards, each with its
 * null model and what already explains the signal (Section 1 and the abstract of the paper).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, enter, ease, easeInOut } from '../../lib/anim';
import { Eyebrow, IconChip, panelStyle, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { MarketsIcon, FraudIcon, FailureIcon, NetworkIcon, LaunderingIcon } from '../../icons';
import data from '../../data/intro.json';
import { T } from './timeline';

const K = data.cards;
const fmt = (v: number) => v.toLocaleString('en-US');
const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export const STUDIES = [
	{
		icon: MarketsIcon,
		title: 'Equity markets',
		data: `${words[K.marketUniverses] ?? K.marketUniverses} markets, from index blocks to cryptocurrencies`,
		null: 'Elliptical twins: the same covariance and tails',
		known: 'Volatility, correlation and tails',
		cite: `Replicating ${REF.gidea2018}`
	},
	{
		icon: FraudIcon,
		title: 'Accounting fraud',
		data: 'The AAER misstatement benchmark of US firms',
		null: 'Labels shuffled among firms with the same linear score',
		known: 'A linear score',
		cite: `Benchmark: ${REF.bao2020}`
	},
	{
		icon: FailureIcon,
		title: 'Corporate failure',
		data: `${fmt(K.firms)} Taiwanese firms`,
		null: 'Labels shuffled among firms with the same linear score',
		known: 'A linear score',
		cite: `Data: ${REF.liang2016}; after ${REF.qiu2020}`
	},
	{
		icon: NetworkIcon,
		title: 'Bitcoin payments',
		data: `${fmt(K.ellipticLabelled)} labelled transactions on the Elliptic graph`,
		null: 'Labels shuffled within strata of time, degree and size',
		known: 'The transaction’s own features',
		cite: `Data: ${REF.weber2019}`
	},
	{
		icon: LaunderingIcon,
		title: 'Laundering rings',
		data: `${(K.amlTransfers / 1e6).toFixed(1)} million synthetic transfers on two benchmarks`,
		null: 'Degree-preserving rewired graphs',
		known: 'Where money goes round',
		cite: `Data: ${REF.altman2023}; ${REF.chen2026}`
	}
] as const;

export const CARD = { w: 320, h: 640, gap: 28, top: 250 };
export const cardX = (i: number) => (1920 - (5 * CARD.w + 4 * CARD.gap)) / 2 + i * (CARD.w + CARD.gap);

const Rule: React.FC<{ u: number }> = ({ u }) => (
	<div style={{ height: 1, width: `${100 * u}%`, background: C.line, margin: '20px 0 18px' }} />
);

export const Studies: React.FC<{ t: number }> = ({ t }) => {
	if (t < T.five - 0.4) return null;
	const leave = prog(t, T.money - 0.25, T.money + 0.45, ease);
	if (leave >= 1) return null;
	const dim = prog(t, T.newEnd + 0.05, T.newEnd + 0.6, ease);
	const lift = prog(t, T.fifth - 0.1, T.fifth + 0.5, easeInOut);
	return (
		<AbsoluteFill>
			{STUDIES.map((s, i) => {
				const five = i === 4;
				const appear = enter(t, T.five - 0.25 + 0.11 * i, 0.8, 50, 10);
				const nullIn = enter(t, T.null - 0.1 + 0.16 * i, 0.7, 12, 6);
				// the fifth card's verdict is told by the finale, which grows out of the card
				const knownAt = five ? Infinity : T.four - 0.1 + 0.2 * i;
				const knownIn = enter(t, knownAt, 0.7, 12, 6);
				const op = five ? 1 - leave : (1 - 0.62 * dim) * (1 - leave);
				const dx = five ? 0 : -120 * leave;
				return (
					<div
						key={s.title}
						style={{
							position: 'absolute',
							left: cardX(i),
							top: CARD.top,
							width: CARD.w,
							height: CARD.h,
							padding: '26px 26px',
							boxSizing: 'border-box',
							...panelStyle,
							border: `1px solid ${five ? `rgba(242, 141, 182, ${0.12 + 0.5 * lift})` : C.lineFaint}`,
							boxShadow: five
								? `0 30px 80px -30px rgba(0,0,0,0.8), 0 0 ${60 * lift}px rgba(242, 141, 182, ${0.22 * lift})`
								: panelStyle.boxShadow,
							opacity: Number(appear.opacity) * op,
							transform: `${appear.transform} translate(${dx}px, ${five ? -14 * lift : 0}px)`,
							filter: !five && dim > 0 ? `saturate(${1 - 0.7 * dim})` : appear.filter
						}}
					>
						<Eyebrow size={14}>
							<IconChip icon={s.icon} size={42} color={five ? (lift > 0.5 ? C.rose : C.gold) : C.gold} bg={five && lift > 0.5 ? C.roseSoft : C.goldSoft} />
							Study {i + 1}
						</Eyebrow>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 36, color: C.inkBright, margin: '18px 0 10px', lineHeight: 1.05 }}>
							{s.title}
						</div>
						<div style={{ fontFamily: F.ui, fontSize: 16.5, lineHeight: 1.45, color: C.inkDim, minHeight: 72 }}>{s.data}</div>
						<div style={nullIn}>
							<Rule u={1} />
							<Eyebrow size={12.5} color={C.gold} style={{ marginBottom: 10 }}>
								Null model
							</Eyebrow>
							<div style={{ fontFamily: F.body, fontSize: 20, lineHeight: 1.38, color: C.ink, minHeight: 84 }}>{s.null}</div>
						</div>
						<div style={knownIn}>
							<Rule u={1} />
							<Eyebrow size={12.5} color={five ? C.rose : C.inkFaint} style={{ marginBottom: 10 }}>
								{five ? 'Topology adds' : 'Already known to'}
							</Eyebrow>
							<div
								style={{
									fontFamily: F.body,
									fontStyle: 'italic',
									fontSize: 21,
									lineHeight: 1.35,
									color: five ? C.rose : C.inkDim
								}}
							>
								{s.known}
							</div>
						</div>
						<Cite size={13} style={{ position: 'absolute', left: 26, right: 26, bottom: 22, ...enter(t, T.five + 0.4 + 0.11 * i, 0.7, 6, 3) }}>
							{s.cite}
						</Cite>
					</div>
				);
			})}
		</AbsoluteFill>
	);
};
