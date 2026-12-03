/** A HugeIcons icon (Stroke Rounded), drawn as plain SVG, as the site's Icon.svelte does. */
import React from 'react';

type IconData = readonly (readonly [string, { readonly [key: string]: string | number }])[];

const camel = (k: string) => k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());

export const Icon: React.FC<{
	icon: IconData;
	size?: number;
	strokeWidth?: number;
	color?: string;
	style?: React.CSSProperties;
}> = ({ icon, size = 18, strokeWidth = 1.6, color = 'currentColor', style }) => (
	<svg
		xmlns="http://www.w3.org/2000/svg"
		width={size}
		height={size}
		viewBox="0 0 24 24"
		fill="none"
		style={{ color, flex: 'none', display: 'block', ...style }}
	>
		{icon.map(([tag, attrs], i) => {
			const a: Record<string, string | number> = {};
			for (const [k, v] of Object.entries(attrs)) {
				if (k === 'key') continue;
				a[camel(k)] = k === 'strokeWidth' || k === 'stroke-width' ? strokeWidth : v;
			}
			return React.createElement(tag, { key: i, ...a });
		})}
	</svg>
);
