/** The site's academic furniture, as React pieces: panel, eyebrow, icon chip. */
import React from 'react';
import { C, F } from '../theme';
import { Icon } from './Icon';

export const panelStyle: React.CSSProperties = {
	background: C.panel,
	border: `1px solid ${C.lineFaint}`,
	borderRadius: 18,
	boxShadow: '0 30px 80px -30px rgba(0,0,0,0.8), 0 2px 0 rgba(255,255,255,0.02) inset',
	backdropFilter: 'blur(6px)'
};

export const Eyebrow: React.FC<{
	children: React.ReactNode;
	size?: number;
	color?: string;
	style?: React.CSSProperties;
}> = ({ children, size = 15, color = C.gold, style }) => (
	<div
		style={{
			fontFamily: F.ui,
			fontSize: size,
			fontWeight: 500,
			letterSpacing: '0.18em',
			textTransform: 'uppercase',
			color,
			display: 'flex',
			alignItems: 'center',
			gap: size * 0.6,
			lineHeight: 1.3,
			...style
		}}
	>
		{children}
	</div>
);

type IconData = Parameters<typeof Icon>[0]['icon'];

export const IconChip: React.FC<{ icon: IconData; size?: number; color?: string; bg?: string }> = ({
	icon,
	size = 34,
	color = C.gold,
	bg = C.goldSoft
}) => (
	<span
		style={{
			display: 'inline-grid',
			placeItems: 'center',
			width: size,
			height: size,
			borderRadius: size * 0.29,
			background: bg,
			color,
			flex: 'none'
		}}
	>
		<Icon icon={icon} size={size * 0.55} strokeWidth={1.6} />
	</span>
);

/** Text with the site's iridescent gradient. */
export const Iridescent: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
	children,
	style
}) => (
	<span
		style={{
			background: C.iridescent,
			WebkitBackgroundClip: 'text',
			backgroundClip: 'text',
			color: 'transparent',
			...style
		}}
	>
		{children}
	</span>
);

/**
 * An on-screen citation, in the paper's author–year style, for every mention of other people's
 * work. The works are those of paper/refs/paper.bib (all verified).
 */
export const Cite: React.FC<{ children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({
	children,
	size = 14,
	style
}) => (
	<div
		style={{
			fontFamily: F.ui,
			fontSize: size,
			lineHeight: 1.45,
			color: C.inkFaint,
			display: 'flex',
			alignItems: 'baseline',
			gap: size * 0.55,
			...style
		}}
	>
		<span style={{ width: size * 1.1, height: 1, background: C.gold, opacity: 0.55, flex: 'none', transform: `translateY(-${size * 0.3}px)` }} />
		<span>{children}</span>
	</div>
);
