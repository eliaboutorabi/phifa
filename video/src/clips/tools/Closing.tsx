/**
 * "If topology beats its null, it adds something. If not, it adds nothing new. With these tools,
 * we start where topology first met finance: the markets." The rule of the series, then the road
 * ahead with the next chapter lit.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, enter, ease, easeOut, easeInOut } from '../../lib/anim';
import { Eyebrow, IconChip, Iridescent } from '../../components/ui';
import { TutorialIcon, MarketsIcon, FailureIcon, NetworkIcon, LaunderingIcon, IdeaIcon } from '../../icons';
import { T } from './timeline';

export const Verdict: React.FC<{ t: number }> = ({ t }) => {
	const a = T.beats - 0.3;
	const out = prog(t, T.with - 0.5, T.with + 0.1, ease);
	if (t < a || out >= 1) return null;
	const line = (on: number, lead: string, rest: React.ReactNode, dim = false) => (
		<div style={{ display: 'flex', alignItems: 'baseline', gap: 26, opacity: on, transform: `translateY(${(1 - on) * 16}px)` }}>
			<span style={{ fontFamily: F.ui, fontSize: 24, letterSpacing: '0.16em', textTransform: 'uppercase', color: dim ? C.inkFaint : C.gold, width: 380, textAlign: 'right' }}>{lead}</span>
			<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 84, lineHeight: 1.1, color: dim ? C.inkDim : C.inkBright }}>{rest}</span>
		</div>
	);
	return (
		<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ display: 'grid', gap: 40, marginLeft: -120 }}>
				{line(prog(t, T.beats - 0.15, T.beats + 0.6, easeOut), 'Beats its null', <Iridescent>adds something</Iridescent>)}
				{line(prog(t, T.not - 0.15, T.not + 0.6, easeOut), 'Does not', 'adds nothing new', true)}
			</div>
		</AbsoluteFill>
	);
};

const STOPS = [
	{ icon: TutorialIcon, label: 'The tools' },
	{ icon: MarketsIcon, label: 'Markets' },
	{ icon: FailureIcon, label: 'Fraud and failure' },
	{ icon: NetworkIcon, label: 'Payment networks' },
	{ icon: LaunderingIcon, label: 'Laundering rings' },
	{ icon: IdeaIcon, label: 'What it means' }
];

export const Next: React.FC<{ t: number }> = ({ t }) => {
	const a = T.with - 0.2;
	if (t < a) return null;
	const line = prog(t, a + 0.1, a + 1.2, easeInOut);
	const here = prog(t, T.markets - 0.3, T.markets + 0.5, easeOut);
	const fade = prog(t, T.end - 0.9, T.end, ease);
	const X0 = 260,
		X1 = 1660,
		Y = 540;
	const xAt = (i: number) => X0 + ((X1 - X0) * i) / (STOPS.length - 1);
	return (
		<AbsoluteFill>
			<div style={{ position: 'absolute', top: 340, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={18} style={{ letterSpacing: '0.32em' }}>
					The road ahead
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
				<line x1={X0} x2={X0 + (X1 - X0) * line} y1={Y} y2={Y} stroke={C.lineStrong} strokeWidth={1.2} />
				<line x1={X0} x2={X0 + (xAt(1) - X0) * here} y1={Y} y2={Y} stroke={C.goldBright} strokeWidth={2.4} />
			</svg>
			{STOPS.map((s, i) => {
				const on = prog(t, a + 0.15 + i * 0.15, a + 0.6 + i * 0.15, easeOut);
				const lit = i === 1 ? here : 0;
				const done = i === 0;
				return (
					<div
						key={s.label}
						style={{
							position: 'absolute',
							left: xAt(i) - 110,
							top: Y - 23,
							width: 220,
							display: 'grid',
							justifyItems: 'center',
							gap: 18,
							opacity: on * (i > 1 ? 1 - 0.45 * here : 1),
							transform: `translateY(${(1 - on) * 14}px) scale(${1 + 0.12 * lit})`
						}}
					>
						<div style={{ borderRadius: 14, boxShadow: `0 0 ${36 * lit}px rgba(242, 205, 135, ${0.45 * lit})`, background: C.bg1, opacity: done ? 0.6 : 1 }}>
							<IconChip icon={s.icon} size={46} />
						</div>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 28, color: lit > 0.5 ? C.goldBright : done ? C.inkFaint : C.ink, textAlign: 'center', lineHeight: 1.1 }}>
							{s.label}
						</div>
						{i === 1 && (
							<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.24em', textTransform: 'uppercase', color: C.gold, opacity: here, marginTop: -6 }}>Next · Chapter 2</div>
						)}
					</div>
				);
			})}
			<AbsoluteFill style={{ background: C.bg0, opacity: fade }} />
		</AbsoluteFill>
	);
};
