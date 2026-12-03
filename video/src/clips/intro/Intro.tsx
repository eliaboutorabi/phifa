/**
 * Clip 1: "Hello, and here is a summary of what to expect." About 35 seconds.
 * Every scene reads the global time t (s) and keys its entrances on the narration's words.
 */
import React from 'react';
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from 'remotion';
import { Backdrop, Furniture } from '../../components/Backdrop';
import { prog, clamp, lerp } from '../../lib/anim';
import { N, T, TAKE, MUSIC } from './timeline';
import { Title } from './Title';
import { Persistence } from './Persistence';
import { Promise as PromiseScene } from './Promise';
import { Question } from './Question';
import { Studies } from './Studies';
import { Finale } from './Finale';
import { Outro } from './Outro';

export const Intro: React.FC = () => {
	const frame = useCurrentFrame();
	const { fps, durationInFrames } = useVideoConfig();
	const t = frame / fps;
	const D = durationInFrames / fps;
	// the page furniture comes in after the title and leaves for the end card
	const furniture = prog(t, 0.4, 1.4) * (1 - prog(t, T.end - 1.9, T.end - 1.3));
	const fadeIn = prog(t, 0, 0.8);
	// how present the voice is at time t: 1 while ELI speaks, easing in 0.35 s before a sentence and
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
				<Title t={t} />
				<Persistence t={t} />
				<PromiseScene t={t} />
				<Question t={t} />
				<Studies t={t} />
				<Finale t={t} />
				<Outro t={t} />
				<Furniture footer={['phifa · What does topology add?', 'Introduction']} furniture={furniture} />
			</AbsoluteFill>
			{N.segments.map((s, i) => (
				<Sequence key={i} from={Math.round(s.start * fps)} durationInFrames={Math.ceil((s.to - s.from) * fps) + 1}>
					<Audio
						src={staticFile(TAKE)}
						trimBefore={Math.round(s.from * fps)}
						trimAfter={Math.round(s.to * fps)}
						volume={(f) => interpolate(f, [0, 2, (s.to - s.from) * fps - 3, (s.to - s.from) * fps], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })}
					/>
				</Sequence>
			))}
			<Audio
				src={staticFile(MUSIC)}
				volume={(f) => {
					// the take sits at -16 LUFS and the score at -20: under the voice the score is about 15 dB down
					const base = lerp(0.6, 0.28, voice(f / fps));
					const inn = interpolate(f, [0, 1.2 * fps], [0, 1], { extrapolateRight: 'clamp' });
					const out = interpolate(f, [durationInFrames - 1.4 * fps, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
					return base * inn * out;
				}}
			/>
		</AbsoluteFill>
	);
};
