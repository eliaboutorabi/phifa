/**
 * "If topology beats its null, it adds something. If not, it adds nothing new. With these tools,
 * we start where topology first met finance: the markets." The rule of the series, then the road
 * ahead with the next chapter lit.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut } from '../../lib/anim';
import { Iridescent } from '../../components/ui';
import { RoadAhead } from '../../components/RoadAhead';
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

export const Next: React.FC<{ t: number }> = ({ t }) => <RoadAhead t={t} a={T.with - 0.2} litAt={T.markets} end={T.end} next={1} />;
