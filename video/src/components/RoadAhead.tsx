/**
 * The road ahead: the series' six chapters on one line, the ones behind dimmed and the next one lit.
 * Every clip ends on it, so the viewer always knows where they are.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../theme';
import { prog, enter, ease, easeOut, easeInOut } from '../lib/anim';
import { Eyebrow, IconChip } from './ui';
import { TutorialIcon, MarketsIcon, FailureIcon, NetworkIcon, LaunderingIcon, IdeaIcon } from '../icons';

export const STOPS = [
	{ icon: TutorialIcon, label: 'The tools' },
	{ icon: MarketsIcon, label: 'Markets' },
	{ icon: FailureIcon, label: 'Fraud and failure' },
	{ icon: NetworkIcon, label: 'Payment networks' },
	{ icon: LaunderingIcon, label: 'Laundering rings' },
	{ icon: IdeaIcon, label: 'What it means' }
];

/**
 * @param a     when the road comes in (s)
 * @param litAt when the next stop lights up (s), as the narration names it
 * @param end   the clip's end (s): the road fades to the page's darkest navy over its last 0.9 s
 * @param next  index of the next chapter in STOPS; the ones before it are done
 */
export const RoadAhead: React.FC<{ t: number; a: number; litAt: number; end: number; next: number }> = ({ t, a, litAt, end, next }) => {
	if (t < a) return null;
	const line = prog(t, a + 0.1, a + 1.2, easeInOut);
	const here = prog(t, litAt - 0.3, litAt + 0.5, easeOut);
	const fade = prog(t, end - 0.9, end, ease);
	const X0 = 260,
		X1 = 1660,
		Y = 540;
	const xAt = (i: number) => X0 + ((X1 - X0) * i) / (STOPS.length - 1);
	// the part already travelled is gold from the start; the last leg draws in as the stop lights
	const done = xAt(next - 1);
	return (
		<AbsoluteFill>
			<div style={{ position: 'absolute', top: 340, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={18} style={{ letterSpacing: '0.32em' }}>
					The road ahead
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
				<line x1={X0} x2={X0 + (X1 - X0) * line} y1={Y} y2={Y} stroke={C.lineStrong} strokeWidth={1.2} />
				{next > 1 && <line x1={X0} x2={X0 + (done - X0) * line} y1={Y} y2={Y} stroke={C.gold} strokeOpacity={0.55} strokeWidth={1.8} />}
				<line x1={done} x2={done + (xAt(next) - done) * here} y1={Y} y2={Y} stroke={C.goldBright} strokeWidth={2.4} />
			</svg>
			{STOPS.map((s, i) => {
				const on = prog(t, a + 0.15 + i * 0.15, a + 0.6 + i * 0.15, easeOut);
				const lit = i === next ? here : 0;
				const past = i < next;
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
							opacity: on * (i > next ? 1 - 0.45 * here : 1),
							transform: `translateY(${(1 - on) * 14}px) scale(${1 + 0.12 * lit})`
						}}
					>
						<div style={{ borderRadius: 14, boxShadow: `0 0 ${36 * lit}px rgba(242, 205, 135, ${0.45 * lit})`, background: C.bg1, opacity: past ? 0.6 : 1 }}>
							<IconChip icon={s.icon} size={46} />
						</div>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 28, color: lit > 0.5 ? C.goldBright : past ? C.inkFaint : C.ink, textAlign: 'center', lineHeight: 1.1 }}>
							{s.label}
						</div>
						{i === next && (
							<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.24em', textTransform: 'uppercase', color: C.gold, opacity: here, marginTop: -6 }}>
								Next · Chapter {next + 1}
							</div>
						)}
					</div>
				);
			})}
			<AbsoluteFill style={{ background: C.bg0, opacity: fade }} />
		</AbsoluteFill>
	);
};
