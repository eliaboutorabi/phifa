/**
 * "So topology helps where money goes round, until a launderer adds one step. It is the clearest gain
 * in our five studies, and it is small. Next: what it all means."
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
				<Eyebrow size={18} style={{ letterSpacing: '0.32em', ...enter(t, a + 0.2, 0.7, 8, 4) }}>
					Study 5 · what we found
				</Eyebrow>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 76, lineHeight: 1.1, color: C.inkBright, marginTop: 44, ...enter(t, T.so + 0.2, 0.8, 14, 6) }}>
					Topology helps where money goes round,
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 64, lineHeight: 1.15, marginTop: 18, ...enter(t, T.step - 1.6, 0.9, 14, 6) }}>
					<Iridescent>until a launderer adds one step.</Iridescent>
				</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 32, color: C.inkDim, marginTop: 60, ...enter(t, T.clearest + 0.1, 0.8, 10, 4) }}>
					The clearest gain in our five studies,
				</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 32, color: C.inkBright, marginTop: 10, ...enter(t, T.small - 0.7, 0.8, 10, 4) }}>
					and a small one.
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Next: React.FC<{ t: number }> = ({ t }) => <RoadAhead t={t} a={T.next - 0.2} litAt={T.means} end={T.end} next={5} />;
