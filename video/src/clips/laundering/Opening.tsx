/**
 * "When accounts pay accounts, money can come back to where it started. Round-tripping, the scheme
 * behind most topological ideas for anti-money laundering, is then a directed cycle."
 *
 * The toy payment window of the site's playground (as in the intro and clip 5): ordinary transfers
 * in faint gold, a planted ring of five accounts in rose with money moving round it.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { PaymentGraph } from '../../components/PaymentGraph';
import { T } from './timeline';

export const Opening: React.FC<{ t: number }> = ({ t }) => {
	const a = T.ring - 0.1;
	const out = prog(t, T.data - 0.7, T.data - 0.1, ease);
	if (t < a || out >= 1) return null;
	const reveal = prog(t, a, a + 2.6, easeOut);
	const focus = prog(t, T.round - 0.3, T.round + 1.4);
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Money that comes back
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<PaymentGraph t={t} scale={330} cx={1240} cy={580} reveal={reveal} focus={focus} mark={1.25} id="openRing" />
			</svg>
			<div style={{ position: 'absolute', left: 190, top: 380, width: 640 }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 46, color: C.inkDim, lineHeight: 1.15, ...enter(t, T.ring + 0.3, 0.9, 12, 5) }}>
					Accounts pay accounts,
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 46, color: C.inkDim, lineHeight: 1.15, marginTop: 6, ...enter(t, T.ring + 1.6, 0.9, 12, 5) }}>
					and money can come back.
				</div>
				<div style={{ height: 1, width: 120, background: C.gold, opacity: 0.6 * focus, margin: '44px 0 36px' }} />
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 62, color: C.inkBright, lineHeight: 1.1, ...enter(t, T.round - 0.1, 0.9, 12, 5) }}>
					Round-tripping
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 18, color: C.inkDim, marginTop: 14, lineHeight: 1.5, maxWidth: 520, ...enter(t, T.round + 0.9, 0.9, 8, 4) }}>
					the scheme behind most topological ideas for anti-money laundering
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 62, lineHeight: 1.1, marginTop: 30, ...enter(t, T.directed - 0.5, 0.9, 12, 5) }}>
					<Iridescent>is a directed cycle.</Iridescent>
				</div>
			</div>
			<div style={{ position: 'absolute', left: 1240 - 330, top: 940, width: 660, textAlign: 'center', fontFamily: F.ui, fontSize: 14, color: C.inkFaint, opacity: reveal }}>
				A toy window of payments, from the site’s playground: a ring of five accounts in rose.
			</div>
		</AbsoluteFill>
	);
};
