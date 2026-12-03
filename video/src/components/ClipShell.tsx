/**
 * What every clip shares: the page (Backdrop), the scenes, the plate and footer (Furniture), the
 * narration placed sentence by sentence, and the score, which sits under the voice and swells a
 * little only where nobody speaks.
 */
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { Backdrop, Furniture } from './Backdrop';
import { prog, clamp, lerp } from '../lib/anim';
import type { Placed } from '../lib/narration';

export const ClipShell: React.FC<{
	/** the narration take placed on the timeline */
	N: Placed;
	/** public paths of the levelled take and score (scripts/master.py) */
	take: string;
	music: string;
	footer: [string, string];
	/** when the plate comes in and when it leaves (s) */
	furnitureIn?: [number, number];
	furnitureOut?: [number, number];
	/** score gain where nobody speaks and under the voice (take at -16 LUFS, score at -20) */
	musicOpen?: number;
	musicUnder?: number;
	children: (t: number) => React.ReactNode;
}> = ({ N, take, music, footer, furnitureIn = [0.4, 1.4], furnitureOut, musicOpen = 0.6, musicUnder = 0.28, children }) => {
	const frame = useCurrentFrame();
	const { fps, durationInFrames } = useVideoConfig();
	const t = frame / fps;
	const D = durationInFrames / fps;
	const [o0, o1] = furnitureOut ?? [D - 1.9, D - 1.3];
	const furniture = prog(t, furnitureIn[0], furnitureIn[1]) * (1 - prog(t, o0, o1));
	const fadeIn = prog(t, 0, 0.8);
	// how present the voice is at time u: 1 while it speaks, easing in 0.35 s before a sentence and
	// off over 0.8 s after it, so the music swells only where nobody speaks and never steps
	const voice = (u: number) =>
		Math.max(
			0,
			...N.segments.map((s) => {
				const a = s.start,
					b = s.start + (s.to - s.from);
				if (u >= a && u <= b) return 1;
				return u < a ? clamp(1 - (a - u) / 0.35) : clamp(1 - (u - b) / 0.8);
			})
		);
	return (
		<AbsoluteFill style={{ background: '#04060c', fontVariantNumeric: 'lining-nums', fontKerning: 'normal' }}>
			<AbsoluteFill style={{ opacity: fadeIn }}>
				<Backdrop t={t} duration={D} />
				{children(t)}
				<Furniture footer={footer} furniture={furniture} />
			</AbsoluteFill>
			{N.segments.map((s, i) => (
				<Sequence key={i} from={Math.round(s.start * fps)} durationInFrames={Math.ceil((s.to - s.from) * fps) + 1}>
					<Audio
						src={staticFile(take)}
						trimBefore={Math.round(s.from * fps)}
						trimAfter={Math.round(s.to * fps)}
						volume={(f) =>
							interpolate(f, [0, 2, (s.to - s.from) * fps - 3, (s.to - s.from) * fps], [0, 1, 1, 0], {
								extrapolateLeft: 'clamp',
								extrapolateRight: 'clamp'
							})
						}
					/>
				</Sequence>
			))}
			<Audio
				src={staticFile(music)}
				volume={(f) => {
					const base = lerp(musicOpen, musicUnder, voice(f / fps));
					const inn = interpolate(f, [0, 1.2 * fps], [0, 1], { extrapolateRight: 'clamp' });
					const out = interpolate(f, [durationInFrames - 1.4 * fps, durationInFrames], [1, 0], {
						extrapolateLeft: 'clamp',
						extrapolateRight: 'clamp'
					});
					return base * inn * out;
				}}
			/>
		</AbsoluteFill>
	);
};
