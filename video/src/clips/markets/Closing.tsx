/**
 * "So in markets, the landscape norm is a noisy index of volatility, correlation and tails. Against a
 * fair null, it adds nothing new. And the null matters as much as the statistic. Next, maps of
 * firms: fraud and failure." The study's reading, its lesson, and the road ahead.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { RoadAhead } from '../../components/RoadAhead';
import { T } from './timeline';

export const Verdict: React.FC<{ t: number }> = ({ t }) => {
	const a = T.so - 0.3;
	const out = prog(t, T.next - 0.6, T.next, ease);
	if (t < a || out >= 1) return null;
	const words = ['volatility,', 'correlation', 'and tails.'];
	const nw = prog(t, T.noisy - 0.2, T.noisy + 0.6, easeOut);
	return (
		<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center', gap: 0 }}>
				<Eyebrow size={18} style={{ letterSpacing: '0.32em', ...enter(t, a, 0.7, 8, 4) }}>
					Study 1 · what we found
				</Eyebrow>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 34, color: C.inkDim, marginTop: 40, ...enter(t, T.so - 0.1, 0.8, 10, 4) }}>
					In markets, the landscape norm is a noisy index of
				</div>
				<div style={{ display: 'flex', gap: 24, marginTop: 12, fontFamily: F.elegant, fontWeight: 600, fontSize: 88, lineHeight: 1.1, color: C.inkBright }}>
					{words.map((w, i) => (
						<span key={w} style={{ ...enter(t, T.noisy + 0.25 + 0.45 * i, 0.7, 14, 6), opacity: nw * enter(t, T.noisy + 0.25 + 0.45 * i, 0.7).opacity }}>
							{w}
						</span>
					))}
				</div>
				<div style={{ display: 'flex', alignItems: 'baseline', gap: 26, marginTop: 56, ...enter(t, T.fair - 0.15, 0.8, 12, 5) }}>
					<span style={{ fontFamily: F.ui, fontSize: 22, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.inkFaint }}>Against a fair null</span>
					<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 60, color: C.inkDim }}>it adds nothing new</span>
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 60, marginTop: 52, ...enter(t, T.matters - 0.15, 0.9, 14, 6) }}>
					<Iridescent>The null matters as much as the statistic.</Iridescent>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Next: React.FC<{ t: number }> = ({ t }) => <RoadAhead t={t} a={T.next - 0.2} litAt={T.fraud} end={T.end} next={2} />;
