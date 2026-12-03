/**
 * "So on maps of firms, Ball Mapper draws a linear gradient, and draws it faithfully. That makes a
 * good picture for explaining a model's flags to an auditor, but not a discovery. Next, money in
 * motion: payment networks." The studies' reading, and the road ahead.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, enter } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { RoadAhead } from '../../components/RoadAhead';
import { T } from './timeline';

export const Verdict: React.FC<{ t: number }> = ({ t }) => {
	const a = T.so - 0.3;
	const out = prog(t, T.next - 0.6, T.next, ease);
	if (t < a || out >= 1) return null;
	return (
		<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ display: 'grid', justifyItems: 'center', textAlign: 'center' }}>
				<Eyebrow size={18} style={{ letterSpacing: '0.32em', ...enter(t, a, 0.7, 8, 4) }}>
					Studies 2 and 3 · what we found
				</Eyebrow>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 34, color: C.inkDim, marginTop: 40, ...enter(t, T.so - 0.1, 0.8, 10, 4) }}>
					On maps of firms, Ball Mapper draws
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 92, lineHeight: 1.1, color: C.inkBright, marginTop: 12, ...enter(t, T.so + 1.4, 0.8, 14, 6) }}>
					a linear gradient, <span style={{ ...enter(t, T.faithfully - 0.2, 0.8, 0, 4) }}>faithfully.</span>
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 50, color: C.inkDim, marginTop: 52, ...enter(t, T.picture - 0.15, 0.8, 12, 5) }}>
					A good picture for explaining a model’s flags
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 64, marginTop: 30, ...enter(t, T.discovery - 0.9, 0.9, 14, 6) }}>
					<Iridescent>but not a discovery.</Iridescent>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Next: React.FC<{ t: number }> = ({ t }) => <RoadAhead t={t} a={T.next - 0.2} litAt={T.payment} end={T.end} next={3} />;
