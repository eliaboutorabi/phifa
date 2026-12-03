/** "Every study in this paper uses the same few tools. Here they are." The chapter card. */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { enter, prog, ease } from '../../lib/anim';
import { Eyebrow, IconChip } from '../../components/ui';
import { TutorialIcon } from '../../icons';
import { T } from './timeline';

const TOOLS = ['Persistent homology', 'Landscapes', 'Ball Mapper', 'Null models'];

export const Opening: React.FC<{ t: number }> = ({ t }) => {
	const out = prog(t, T.take - 0.6, T.take + 0.1, ease);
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
					<IconChip icon={TutorialIcon} size={64} />
				</div>
				<Eyebrow size={19} style={{ marginTop: 34, letterSpacing: '0.32em', ...enter(t, 0.35, 0.8, 10, 4) }}>
					Chapter 1
				</Eyebrow>
				<div
					style={{
						width: 420 * rule,
						height: 1,
						margin: '24px 0 26px',
						background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
						opacity: 0.7
					}}
				/>
				<h1
					style={{
						fontFamily: F.elegant,
						fontWeight: 600,
						fontSize: 150,
						lineHeight: 1,
						letterSpacing: '-0.01em',
						color: C.inkBright,
						margin: 0,
						...enter(t, 0.5, 1.0, 24, 10)
					}}
				>
					The tools
				</h1>
				<div style={{ display: 'flex', gap: 22, marginTop: 44, alignItems: 'center' }}>
					{TOOLS.map((s, i) => (
						<React.Fragment key={s}>
							{i > 0 && <span style={{ width: 5, height: 5, borderRadius: 3, background: C.gold, ...enter(t, T.here - 0.2 + 0.18 * i, 0.6), opacity: 0.55 * enter(t, T.here - 0.2 + 0.18 * i, 0.6).opacity }} />}
							<span
								style={{
									fontFamily: F.ui,
									fontSize: 22,
									letterSpacing: '0.12em',
									textTransform: 'uppercase',
									color: C.inkDim,
									...enter(t, T.here - 0.3 + 0.18 * i, 0.7, 10, 4)
								}}
							>
								{s}
							</span>
						</React.Fragment>
					))}
				</div>
			</div>
		</AbsoluteFill>
	);
};
