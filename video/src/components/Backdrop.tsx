/**
 * The page every clip is set on: the site's deep navy, its two faint body glows drifting very
 * slowly, a vignette, and quiet page furniture (a hairline plate and a running footer), as in a
 * well-set printed plate. Nothing decorative competes with the figures.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../theme';

export const Backdrop: React.FC<{
	t: number;
	duration: number;
}> = ({ t, duration }) => {
	const u = t / duration;
	// the site's --body-glow-1 (violet) and --body-glow-2 (teal), slowly drifting
	const g1 = { x: 22 + 10 * u, y: 18 + 4 * Math.sin(u * Math.PI) };
	const g2 = { x: 82 - 8 * u, y: 78 - 6 * u };
	return (
		<AbsoluteFill style={{ background: C.bg0 }}>
			<AbsoluteFill
				style={{
					background: `radial-gradient(110% 90% at 50% 45%, ${C.bg2} 0%, ${C.bg1} 55%, ${C.bg0} 100%)`
				}}
			/>
			<AbsoluteFill
				style={{
					background: `radial-gradient(42% 46% at ${g1.x}% ${g1.y}%, rgba(164, 147, 255, 0.075), transparent 70%),
						radial-gradient(40% 44% at ${g2.x}% ${g2.y}%, rgba(95, 214, 207, 0.06), transparent 70%)`
				}}
			/>
			<AbsoluteFill
				style={{
					background:
						'radial-gradient(140% 110% at 50% 50%, rgba(4,6,12,0) 60%, rgba(4,6,12,0.5) 88%, rgba(4,6,12,0.8) 100%)'
				}}
			/>
		</AbsoluteFill>
	);
};

/** The page furniture, drawn over everything: a hairline plate with corner marks and a footer. */
export const Furniture: React.FC<{ footer?: [string, string]; furniture?: number }> = ({ footer, furniture = 1 }) => (
	<AbsoluteFill style={{ pointerEvents: 'none' }}>
		{/* the plate: a hairline frame with small corner marks, and a running footer */}
		<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: furniture }}>
			<rect x={48} y={48} width={1920 - 96} height={1080 - 96} fill="none" stroke={C.gold} strokeOpacity={0.1} strokeWidth={1} />
			{[
				[48, 48, 1, 1],
				[1872, 48, -1, 1],
				[48, 1032, 1, -1],
				[1872, 1032, -1, -1]
			].map(([x, y, sx, sy], i) => (
				<path key={i} d={`M ${x} ${y + sy * 22} L ${x} ${y} L ${x + sx * 22} ${y}`} fill="none" stroke={C.gold} strokeOpacity={0.45} strokeWidth={1.2} />
			))}
		</svg>
		{footer && (
			<div
				style={{
				position: 'absolute',
				left: 80,
				right: 80,
				bottom: 60,
				display: 'flex',
				justifyContent: 'space-between',
				fontFamily: F.ui,
				fontSize: 13,
				letterSpacing: '0.2em',
				textTransform: 'uppercase',
				color: C.inkGhost,
				opacity: furniture
				}}
			>
				<span>{footer[0]}</span>
				<span>{footer[1]}</span>
			</div>
		)}
	</AbsoluteFill>
);
