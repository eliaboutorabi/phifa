/** Mathematics set with KaTeX, as on the site (the M component), in the page's ink. */
import React from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { C } from '../theme';

export const TeX: React.FC<{ tex: string; size?: number; color?: string; display?: boolean; style?: React.CSSProperties }> = ({
	tex,
	size = 40,
	color = C.inkBright,
	display = false,
	style
}) => (
	<span
		style={{ fontSize: size, color, lineHeight: 1.2, whiteSpace: 'nowrap', display: 'inline-block', ...style }}
		dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { displayMode: display, throwOnError: true, output: 'html' }) }}
	/>
);
