/** A chapter's title card: icon, chapter number, a gold rule, the title, and the question it asks. */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../theme';
import { enter, prog, ease } from '../lib/anim';
import { Eyebrow, IconChip } from './ui';

export const ChapterCard: React.FC<{
	t: number;
	icon: Parameters<typeof IconChip>[0]['icon'];
	chapter: string;
	title: string;
	/** a line under the title, in the body serif */
	question?: string;
	/** a small line above the question, such as the study's number */
	kicker?: string;
	/** when the card leaves (s) */
	out: number;
}> = ({ t, icon, chapter, title, question, kicker, out: o }) => {
	const out = prog(t, o - 0.6, o + 0.1, ease);
	if (out >= 1) return null;
	const rule = prog(t, 0.4, 1.4);
	return (
		<AbsoluteFill
			style={{
				alignItems: 'center',
				justifyContent: 'center',
				opacity: 1 - out,
				transform: `translateY(${-30 * out}px)`,
				filter: out > 0 ? `blur(${5 * out}px)` : undefined
			}}
		>
			<div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center' }}>
				<div style={enter(t, 0.2, 0.8, 10, 4)}>
					<IconChip icon={icon} size={64} />
				</div>
				<Eyebrow size={19} style={{ marginTop: 34, letterSpacing: '0.32em', ...enter(t, 0.35, 0.8, 10, 4) }}>
					{chapter}
				</Eyebrow>
				<div style={{ width: 420 * rule, height: 1, margin: '24px 0 26px', background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`, opacity: 0.7 }} />
				<h1 style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 150, lineHeight: 1, letterSpacing: '-0.01em', color: C.inkBright, margin: 0, ...enter(t, 0.5, 1.0, 24, 10) }}>
					{title}
				</h1>
				{kicker && (
					<div style={{ fontFamily: F.ui, fontSize: 20, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.inkFaint, marginTop: 46, ...enter(t, 1.2, 0.8, 10, 4) }}>{kicker}</div>
				)}
				{question && (
					<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 38, color: C.inkDim, marginTop: kicker ? 14 : 44, ...enter(t, 1.35, 0.9, 12, 5) }}>{question}</div>
				)}
			</div>
		</AbsoluteFill>
	);
};
