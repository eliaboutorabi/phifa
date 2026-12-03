/**
 * "We ask one question: what does topology add?" A conceptual slide (a balance weighing a gold
 * loop against plain weights) with the question set word by word as it is spoken. The question
 * then becomes the header of the five studies.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, enter, ease, easeInOut } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { ConceptSlide } from '../../components/ConceptSlide';
import { T } from './timeline';

export const Question: React.FC<{ t: number }> = ({ t }) => {
	if (t < T.ask - 0.4) return null;
	const leaveSlide = T.test - 0.55;
	const out = prog(t, leaveSlide, leaveSlide + 0.6, ease);
	const header = prog(t, T.test - 0.25, T.test + 0.55, easeInOut);
	const headerGone = prog(t, T.money - 0.2, T.money + 0.5, ease);
	const words = [
		{ w: 'What', at: T.what },
		{ w: 'does', at: T.does },
		{ w: 'topology', at: T.topology }
	];
	const sweep = prog(t, T.add + 0.35, T.add + 1.1, easeInOut);
	return (
		<AbsoluteFill>
			<ConceptSlide t={t} src="images/concept-balance.png" a={T.ask - 0.35} b={leaveSlide} fade={0.75} origin="72% 45%" textSide="left" />
			{out < 1 && (
				<div
					style={{
						position: 'absolute',
						left: 140,
						top: 360,
						width: 900,
						opacity: 1 - out,
						transform: `translateY(${-20 * out}px)`
					}}
				>
					<Eyebrow size={18} style={{ letterSpacing: '0.32em', marginBottom: 30, ...enter(t, T.one - 0.15, 0.6, 8, 4) }}>
						One question
					</Eyebrow>
					<div
						style={{
							fontFamily: F.elegant,
							fontWeight: 600,
							fontSize: 120,
							lineHeight: 1.02,
							color: C.inkBright,
							letterSpacing: '-0.01em',
							textShadow: '0 2px 40px rgba(4, 6, 12, 0.6)'
						}}
					>
						<div style={{ display: 'flex', gap: '0.24em' }}>
							{words.slice(0, 2).map(({ w, at }) => (
								<span key={w} style={{ display: 'inline-block', ...enter(t, at - 0.08, 0.6, 22, 10) }}>
									{w}
								</span>
							))}
						</div>
						<div style={{ display: 'flex', gap: '0.24em' }}>
							<span style={{ display: 'inline-block', ...enter(t, words[2].at - 0.08, 0.6, 22, 10) }}>{words[2].w}</span>
							<span style={{ display: 'inline-block', position: 'relative', ...enter(t, T.add - 0.08, 0.7, 22, 10) }}>
								<Iridescent>add</Iridescent>?
								<span
									style={{
										position: 'absolute',
										left: 0,
										bottom: -4,
										height: 3,
										width: `${78 * sweep}%`,
										background: C.iridescent,
										borderRadius: 2,
										opacity: 0.9
									}}
								/>
							</span>
						</div>
					</div>
				</div>
			)}
			{header > 0 && headerGone < 1 && (
				<div
					style={{
						position: 'absolute',
						top: 112,
						width: '100%',
						display: 'grid',
						justifyItems: 'center',
						opacity: header * (1 - headerGone),
						transform: `translateY(${(1 - header) * 14}px)`
					}}
				>
					<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 66, lineHeight: 1, color: C.inkBright, letterSpacing: '-0.005em' }}>
						What does topology <Iridescent>add</Iridescent>?
					</div>
				</div>
			)}
		</AbsoluteFill>
	);
};
