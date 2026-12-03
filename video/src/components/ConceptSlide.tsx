/**
 * A conceptual slide: one of the series' still-life illustrations (scripts/images.py), full
 * bleed, feathered into the page, with a slow push-in. Text is set over its empty side by the
 * scene, in the site's typography, never in the image.
 */
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { prog, easeInOut } from '../lib/anim';

export const ConceptSlide: React.FC<{
	t: number;
	src: string;
	/** visible from a to b (s), with fades of length fade */
	a: number;
	b: number;
	fade?: number;
	/** transform origin of the push-in, e.g. '70% 50%' */
	origin?: string;
	/** extra darkening of the side where text sits: 'left' | 'right' */
	textSide?: 'left' | 'right';
}> = ({ t, src, a, b, fade = 0.8, origin = '50% 50%', textSide }) => {
	if (t < a || t > b + fade) return null;
	const o = Math.min(prog(t, a, a + fade, easeInOut), 1 - prog(t, b, b + fade, easeInOut));
	const z = 1.06 - 0.06 * prog(t, a, b + fade, (x) => x);
	const side =
		textSide === 'left'
			? 'linear-gradient(90deg, rgba(4,6,12,0.55) 0%, rgba(4,6,12,0.25) 38%, rgba(4,6,12,0) 60%)'
			: textSide === 'right'
				? 'linear-gradient(270deg, rgba(4,6,12,0.55) 0%, rgba(4,6,12,0.25) 38%, rgba(4,6,12,0) 60%)'
				: 'none';
	return (
		<AbsoluteFill style={{ opacity: o }}>
			<AbsoluteFill
				style={{
					WebkitMaskImage: 'radial-gradient(120% 120% at 50% 50%, black 58%, transparent 92%)',
					maskImage: 'radial-gradient(120% 120% at 50% 50%, black 58%, transparent 92%)'
				}}
			>
				<Img
					src={staticFile(src)}
					style={{
						width: '100%',
						height: '100%',
						objectFit: 'cover',
						transform: `scale(${z})`,
						transformOrigin: origin,
						filter: 'saturate(0.92) brightness(0.96)'
					}}
				/>
			</AbsoluteFill>
			<AbsoluteFill style={{ background: side }} />
		</AbsoluteFill>
	);
};
