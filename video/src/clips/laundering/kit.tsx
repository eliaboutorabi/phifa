/**
 * Pieces clip 6's scenes share: the scene frame (in, out, eyebrow and title) and the forest plot of
 * differences in average precision with their 95% intervals.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, enter, lerp } from '../../lib/anim';
import { Eyebrow } from '../../components/ui';
import { Delta, signed } from './data';

/** A scene that comes in at a, fades and blurs out over [b - 0.6, b], with an eyebrow and a title. */
export const Scene: React.FC<{
	t: number;
	a: number;
	b: number;
	eyebrow: string;
	title?: React.ReactNode;
	sub?: React.ReactNode;
	children: React.ReactNode;
}> = ({ t, a, b, eyebrow, title, sub, children }) => {
	const out = prog(t, b - 0.6, b, ease);
	if (t < a || out >= 1) return null;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					{eyebrow}
				</Eyebrow>
			</div>
			{title && (
				<div style={{ position: 'absolute', left: 260, top: 200, width: 1400, ...enter(t, a + 0.1, 0.8, 10, 4) }}>
					<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.inkBright }}>{title}</div>
					{sub && <div style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim, marginTop: 10, lineHeight: 1.45 }}>{sub}</div>}
				</div>
			)}
			{children}
		</AbsoluteFill>
	);
};

/** A linear scale for differences in average precision. */
export function scale(lo: number, hi: number, x0: number, w: number) {
	return (v: number) => x0 + ((v - lo) / (hi - lo)) * w;
}

/** Vertical gridlines with tick labels and an axis title, under a forest. */
export const DeltaAxis: React.FC<{
	x: (v: number) => number;
	ticks: number[];
	top: number;
	bottom: number;
	on: number;
	label?: string;
	digits?: number;
}> = ({ x, ticks, top, bottom, on, label = 'change in average precision', digits = 2 }) => (
	<g opacity={on}>
		{ticks.map((v) => (
			<g key={v}>
				<line x1={x(v)} x2={x(v)} y1={top} y2={bottom} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
				<text x={x(v)} y={bottom + 26} fill={C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle">
					{v === 0 ? '0' : signed(v, digits)}
				</text>
			</g>
		))}
		{label && (
			<text x={x(0)} y={bottom + 54} fill={C.inkDim} fontFamily={F.ui} fontSize={15} textAnchor="middle">
				{label}
			</text>
		)}
	</g>
);

/** One difference: a whisker for the interval that opens with `whisk`, a marker, and its numbers. */
export const DeltaMark: React.FC<{
	x: (v: number) => number;
	y: number;
	e: Delta;
	color: string;
	whisk?: number;
	open?: boolean;
	r?: number;
	valueX?: number;
	opacity?: number;
}> = ({ x, y, e, color, whisk = 1, open = false, r = 8, valueX, opacity = 1 }) => (
	<g opacity={opacity}>
		<line x1={lerp(x(e.d), x(e.lo), whisk)} x2={lerp(x(e.d), x(e.hi), whisk)} y1={y} y2={y} stroke={color} strokeWidth={2.2} opacity={0.8} />
		{[e.lo, e.hi].map((v) => (
			<line key={v} x1={x(v)} x2={x(v)} y1={y - 7} y2={y + 7} stroke={color} strokeWidth={2} opacity={whisk * 0.8} />
		))}
		<circle cx={x(e.d)} cy={y} r={r} fill={open ? C.bg1 : color} stroke={color} strokeWidth={open ? 2.4 : 0} />
		{valueX !== undefined && (
			<text x={valueX} y={y + 6} fill={C.inkDim} fontFamily={F.ui} fontSize={16}>
				{signed(e.d)}
				<tspan fill={C.inkFaint} opacity={whisk}>
					{'  '}({signed(e.lo)} to {signed(e.hi)})
				</tspan>
			</text>
		)}
	</g>
);

/** A row label in the forest's left column. */
export const RowLabel: React.FC<{ x: number; y: number; children: React.ReactNode; sub?: string; color?: string; size?: number }> = ({
	x,
	y,
	children,
	sub,
	color = C.ink,
	size = 18
}) => (
	<g>
		<text x={x} y={sub ? y - 2 : y + 6} fill={color} fontFamily={F.ui} fontSize={size}>
			{children}
		</text>
		{sub && (
			<text x={x} y={y + 18} fill={C.inkFaint} fontFamily={F.ui} fontSize={14}>
				{sub}
			</text>
		)}
	</g>
);

/** A small arrowhead marker, one per colour, for directed edges. */
export const Arrowhead: React.FC<{ id: string; color: string; size?: number }> = ({ id, color, size = 7 }) => (
	<marker id={id} viewBox="0 0 10 10" refX="9" refY="5" markerWidth={size} markerHeight={size} orient="auto-start-reverse" markerUnits="userSpaceOnUse">
		<path d="M 0 1 L 9 5 L 0 9 z" fill={color} />
	</marker>
);
