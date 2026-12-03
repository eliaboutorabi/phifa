/**
 * "So being relational is not, by itself, a reason for topology to help. But a Bitcoin graph cannot
 * hold a payment that returns to its origin. Next, payment graphs that can: laundering rings."
 * The study's reading, and the road ahead.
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
					Study 4 · what we found
				</Eyebrow>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 34, color: C.inkDim, marginTop: 40, ...enter(t, T.so + 0.2, 0.8, 10, 4) }}>
					Being relational is not, by itself,
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 88, lineHeight: 1.1, color: C.inkBright, marginTop: 12, ...enter(t, T.reason - 0.3, 0.8, 14, 6) }}>
					a reason for topology to help.
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 50, color: C.inkDim, marginTop: 56, ...enter(t, T.origin - 0.1, 0.8, 12, 5) }}>
					But a Bitcoin graph cannot hold
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 64, marginTop: 24, ...enter(t, T.returns - 0.6, 0.9, 14, 6) }}>
					<Iridescent>a payment that returns to its origin.</Iridescent>
				</div>
			</div>
		</AbsoluteFill>
	);
};

export const Next: React.FC<{ t: number }> = ({ t }) => <RoadAhead t={t} a={T.next - 0.2} litAt={T.rings} end={T.end} next={4} />;
