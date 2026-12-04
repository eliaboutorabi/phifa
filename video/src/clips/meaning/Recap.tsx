/**
 * "In markets, the famous crash signal is an index of volatility, correlation and tails. ... Only
 * where money can go round did topology help: a few points on average, more on the laundering that
 * returns, and none of it robust to one extra step."
 *
 * The five studies as a row of cards, each lit as the narration reaches it, with the verdict the
 * paper's discussion gives (sec_discussion.tex, "What topology adds"): four add nothing new; the
 * fifth helps, within limits. The wording follows the discussion; no number is shown.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, IconChip, Iridescent, panelStyle } from '../../components/ui';
import { MarketsIcon, FraudIcon, FailureIcon, NetworkIcon, LaunderingIcon } from '../../icons';
import { T } from './timeline';

const CARDS = [
	{
		icon: MarketsIcon,
		n: 1,
		h: 'Markets',
		body: 'The crash signal is an index of volatility, correlation and tails. Against twins that keep all three, it stands out no more often than a truly elliptical cloud would, and out of sample it adds nothing to the VIX.',
		at: T.markets,
		verdictAt: T.vix - 0.4,
		helps: false
	},
	{
		icon: FraudIcon,
		n: 2,
		h: 'Fraud',
		body: 'The map of misstatement is a picture of a linear score. Local persistent homology knows what accounting items, ratios and simple geometry already know.',
		at: T.firms,
		verdictAt: T.local + 1.8,
		helps: false
	},
	{
		icon: FailureIcon,
		n: 3,
		h: 'Failure',
		body: 'Empty and risky regions of the map come back when failures are shuffled among firms with the same score.',
		at: T.firms + 0.5,
		verdictAt: T.local + 2.2,
		helps: false
	},
	{
		icon: NetworkIcon,
		n: 4,
		h: 'Payment networks',
		body: 'Nothing beyond a transaction’s own features. Illicit payments sit near fewer cycles, not more.',
		at: T.bitcoin,
		verdictAt: T.fewer + 0.4,
		helps: false
	},
	{
		icon: LaunderingIcon,
		n: 5,
		h: 'Laundering rings',
		body: 'A few points on average, more on laundering that goes round. None of it survives one extra step.',
		at: T.round,
		verdictAt: T.none + 0.2,
		helps: true
	}
];

const W = 304,
	G = 25,
	X0 = (1920 - 5 * W - 4 * G) / 2,
	TOP = 270,
	H = 520;

export const Recap: React.FC<{ t: number }> = ({ t }) => {
	const a = T.markets - 0.5;
	const out = prog(t, T.useless - 0.7, T.useless - 0.1, ease);
	if (t < a || out >= 1) return null;
	const current = CARDS.reduce((k, c, i) => (t >= c.at - 0.3 ? i : k), 0);
	return (
		<div style={{ position: 'absolute', inset: 0, opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Five studies, one question
				</Eyebrow>
			</div>
			{CARDS.map((c, i) => {
				const on = prog(t, c.at - 0.5, c.at + 0.5, easeOut);
				const verdict = prog(t, c.verdictAt - 0.3, c.verdictAt + 0.5, easeOut);
				const lit = i === current || (i === 2 && current === 1) || (i === 1 && current === 2);
				const dim = lit ? 1 : 0.62;
				return (
					<div
						key={c.n}
						style={{
							position: 'absolute',
							left: X0 + i * (W + G),
							top: TOP,
							width: W,
							height: H,
							...panelStyle,
							border: `1px solid ${lit ? C.line : C.lineFaint}`,
							opacity: on * dim,
							transform: `translateY(${(1 - on) * 16}px)`
						}}
					>
						<div style={{ position: 'absolute', left: 28, top: 28, right: 24 }}>
							<div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
								<IconChip icon={c.icon} size={40} color={c.helps ? C.blue : C.gold} bg={c.helps ? 'rgba(116, 169, 255, 0.14)' : C.goldSoft} />
								<div style={{ fontFamily: F.ui, fontSize: 13, letterSpacing: '0.18em', color: C.gold }}>STUDY {c.n}</div>
							</div>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 36, color: C.inkBright, marginTop: 22, lineHeight: 1.05 }}>{c.h}</div>
							<div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 16, lineHeight: 1.55 }}>{c.body}</div>
						</div>
						<div style={{ position: 'absolute', left: 28, right: 24, bottom: 30, opacity: verdict, transform: `translateY(${(1 - verdict) * 8}px)` }}>
							<div style={{ height: 1, background: c.helps ? C.blue : C.lineStrong, opacity: 0.6, marginBottom: 16 }} />
							{c.helps ? (
								<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 30, lineHeight: 1.1 }}>
									<Iridescent>helps, within limits</Iridescent>
								</div>
							) : (
								<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 30, color: C.inkFaint, lineHeight: 1.1 }}>adds nothing new</div>
							)}
						</div>
					</div>
				);
			})}
		</div>
	);
};
