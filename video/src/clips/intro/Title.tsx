/** "Hello, and welcome." The paper's title card. */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { enter, prog, ease } from '../../lib/anim';
import { Eyebrow, Iridescent } from '../../components/ui';
import { T } from './timeline';

/** The site's mark (src/lib/assets/favicon.svg), drawn: a loop of six points and its cycle. */
const PTS = [
	[32, 15],
	[47, 24],
	[45, 42],
	[27, 48],
	[16, 35],
	[19, 20]
];
const Mark: React.FC<{ t: number }> = ({ t }) => {
	const ring = prog(t, 0.1, 1.2);
	const path = prog(t, 0.55, 1.5);
	const len = PTS.reduce((s, p, i) => {
		const q = PTS[(i + 1) % PTS.length];
		return s + Math.hypot(q[0] - p[0], q[1] - p[1]);
	}, 0);
	return (
		<svg width={96} height={96} viewBox="0 0 64 64" style={{ marginBottom: 30, overflow: 'visible' }}>
			<circle
				cx={32}
				cy={32}
				r={17}
				fill="none"
				stroke={C.gold}
				strokeWidth={1.1}
				strokeDasharray="3 4"
				opacity={0.85 * ring}
				transform={`rotate(${-90 + 12 * t} 32 32)`}
			/>
			<path
				d={`M${PTS.map((p) => p.join(' ')).join(' L')} Z`}
				fill="none"
				stroke={C.teal}
				strokeWidth={1.1}
				strokeDasharray={len}
				strokeDashoffset={len * (1 - path)}
				opacity={0.9}
			/>
			{PTS.map(([x, y], i) => {
				const u = prog(t, 0.25 + 0.1 * i, 0.6 + 0.1 * i);
				return <circle key={i} cx={x} cy={y} r={2.3 * u} fill={C.goldBright} />;
			})}
		</svg>
	);
};

export const Title: React.FC<{ t: number }> = ({ t }) => {
	const out = prog(t, T.tda - 0.55, T.tda + 0.25, ease);
	if (out >= 1) return null;
	const words = ['What', 'Does', 'Topology'];
	const rule = prog(t, 0.35, 1.5);
	return (
		<AbsoluteFill
			style={{
				alignItems: 'center',
				justifyContent: 'center',
				opacity: 1 - out,
				transform: `translateY(${-40 * out}px) scale(${1 - 0.04 * out})`,
				filter: out > 0 ? `blur(${6 * out}px)` : undefined
			}}
		>
			<div style={{ display: 'grid', justifyItems: 'center', gap: 0, textAlign: 'center' }}>
				<Mark t={t} />
				<Eyebrow size={19} style={{ ...enter(t, 0.25, 0.9, 10, 4), letterSpacing: '0.32em' }}>
					Persistent homology · finance · accounting
				</Eyebrow>
				<div
					style={{
						width: 520 * rule,
						height: 1,
						margin: '26px 0 30px',
						background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
						opacity: 0.7
					}}
				/>
				<h1
					style={{
						fontFamily: F.elegant,
						fontWeight: 600,
						fontSize: 132,
						lineHeight: 1.02,
						letterSpacing: '-0.01em',
						color: C.inkBright,
						margin: 0,
						display: 'flex',
						gap: '0.26em',
						textShadow: '0 0 60px rgba(242, 205, 135, 0.12)'
					}}
				>
					{words.map((wd, i) => (
						<span key={wd} style={{ display: 'inline-block', ...enter(t, 0.45 + 0.16 * i, 1.0, 26, 12) }}>
							{wd}
						</span>
					))}
					<span style={{ display: 'inline-block', ...enter(t, 0.45 + 0.16 * 3, 1.0, 26, 12) }}>
						<Iridescent>Add</Iridescent>?
					</span>
				</h1>
				<p
					style={{
						fontFamily: F.body,
						fontStyle: 'italic',
						fontSize: 31,
						lineHeight: 1.45,
						color: C.inkDim,
						margin: '30px 0 0',
						maxWidth: 1180,
						...enter(t, 1.15, 1.0, 14, 6)
					}}
				>
					A critical review of topological data analysis in finance and accounting,
					<br />
					with five null-calibrated case studies
				</p>
				<div
					style={{
						fontFamily: F.ui,
						fontSize: 19,
						letterSpacing: '0.14em',
						textTransform: 'uppercase',
						color: C.inkFaint,
						marginTop: 40,
						...enter(t, 1.5, 0.9, 10, 4)
					}}
				>
					Elham Aboutorabi · 2026
				</div>
			</div>
		</AbsoluteFill>
	);
};
