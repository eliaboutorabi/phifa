/**
 * "Pictures and numbers like these need a fair comparison: a null model that keeps what simpler
 * statistics already know, and nothing else." The balance of the intro returns as the series'
 * image of a fair comparison.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, enter } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { ConceptSlide } from '../../components/ConceptSlide';
import { T } from './timeline';

export const Fair: React.FC<{ t: number }> = ({ t }) => {
	const a = T.pictures - 0.3;
	const leave = T.window - 0.7;
	const out = prog(t, leave, leave + 0.6, ease);
	if (t < a || out >= 1) return null;
	return (
		<AbsoluteFill>
			<ConceptSlide t={t} src="images/concept-balance.png" a={a} b={leave} fade={0.7} origin="72% 45%" textSide="left" />
			<div style={{ position: 'absolute', left: 150, top: 330, width: 760, opacity: 1 - out, transform: `translateY(${-16 * out}px)` }}>
				<Eyebrow size={18} style={{ letterSpacing: '0.32em', marginBottom: 30, ...enter(t, T.fair - 0.2, 0.7, 8, 4) }}>
					A fair comparison
				</Eyebrow>
				<div
					style={{
						fontFamily: F.elegant,
						fontWeight: 600,
						fontSize: 68,
						lineHeight: 1.08,
						textWrap: 'balance',
						color: C.inkBright,
						textShadow: '0 2px 40px rgba(4, 6, 12, 0.6)',
						...enter(t, T.nullModel - 0.15, 0.8, 18, 8)
					}}
				>
					A null model keeps what simpler statistics already know,
				</div>
				<div
					style={{
						fontFamily: F.elegant,
						fontWeight: 600,
						fontSize: 68,
						lineHeight: 1.08,
						marginTop: 10,
						...enter(t, T.nothingElse - 0.75, 0.8, 18, 8)
					}}
				>
					<Iridescent>and nothing else.</Iridescent>
				</div>
			</div>
		</AbsoluteFill>
	);
};
