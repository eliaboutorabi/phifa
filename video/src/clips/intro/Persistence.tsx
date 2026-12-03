/**
 * "Topological data analysis promises to see the shape of financial data": the landing page's
 * two-loop cloud with a growing Vietoris–Rips complex, and its barcode (computed by the site's
 * engine in scripts/prepare.ts) drawn as the scale grows.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, easeInOut, ease, enter } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import data from '../../data/intro.json';
import { T } from './timeline';

const P = data.cloud.points as [number, number][];
const H0 = (data.cloud.h0 as [number, number | null][])
	.map(([b, d]) => [b, d ?? Infinity] as const)
	.sort((a, b) => b[1] - a[1]);
const H1 = (data.cloud.h1 as [number, number][]).slice().sort((a, b) => a[1] - b[1]);
const EPS_MAX = 1.85;

const SC = 190;
const CX = 640,
	CY = 560,
	X0 = -0.33;
const px = (p: readonly [number, number]) => [CX + (p[0] - X0) * SC, CY - p[1] * SC] as const;
const PX = P.map(px);
const dist = (i: number, j: number) => Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]);
const D = P.map((_, i) => P.map((_, j) => dist(i, j)));

/** the two loops (big: points 0–17, small: 18–29) in angular order, for the H1 highlight */
const loop = (ids: number[]) => {
	const cx = ids.reduce((s, i) => s + P[i][0], 0) / ids.length;
	const cy = ids.reduce((s, i) => s + P[i][1], 0) / ids.length;
	return ids
		.slice()
		.sort((a, b) => Math.atan2(P[a][1] - cy, P[a][0] - cx) - Math.atan2(P[b][1] - cy, P[b][0] - cx))
		.map((i) => PX[i]);
};
const LOOPS = [
	{ pts: loop([...Array(12).keys()].map((k) => k + 18)), pair: H1[0] },
	{ pts: loop([...Array(18).keys()]), pair: H1[1] }
];

// barcode geometry
const BX0 = 1170,
	BW = 540,
	bx = (v: number) => BX0 + (Math.min(v, 1.95) / 1.95) * BW;

export const Persistence: React.FC<{ t: number }> = ({ t }) => {
	const a = T.tda - 0.35;
	const out = prog(t, T.loops - 0.45, T.loops + 0.25, ease);
	if (t < a || out >= 1) return null;
	const eps = EPS_MAX * prog(t, T.tda + 0.15, T.loops - 0.35, easeInOut);
	const show = prog(t, a, a + 0.6);
	const r = (eps / 2) * SC;

	const edges: [number, number][] = [];
	const tris: [number, number, number][] = [];
	for (let i = 0; i < P.length; i++)
		for (let j = i + 1; j < P.length; j++)
			if (D[i][j] <= eps) {
				edges.push([i, j]);
				for (let k = j + 1; k < P.length; k++) if (D[i][k] <= eps && D[j][k] <= eps) tris.push([i, j, k]);
			}

	const barH0 = 6,
		gap0 = 3.4,
		y0 = 330;
	const y1 = y0 + H0.length * (barH0 + gap0) + 58;

	return (
		<AbsoluteFill
			style={{
				opacity: show * (1 - out),
				transform: `scale(${1 - 0.06 * out})`,
				filter: out > 0 ? `blur(${5 * out}px)` : undefined
			}}
		>
			<div style={{ position: 'absolute', top: 128, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Persistent homology
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<defs>
					<filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur stdDeviation="3.2" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
					<filter id="glowRose" x="-20%" y="-20%" width="140%" height="140%">
						<feGaussianBlur stdDeviation="6" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>
				{/* balls */}
				{PX.map(([x, y], i) => (
					<circle key={`b${i}`} cx={x} cy={y} r={r} fill={C.cloudBall} stroke={C.cloudBallEdge} strokeWidth={1} />
				))}
				{/* triangles and edges of the Rips complex */}
				{tris.map(([i, j, k], n) => (
					<polygon
						key={`t${n}`}
						points={`${PX[i][0]},${PX[i][1]} ${PX[j][0]},${PX[j][1]} ${PX[k][0]},${PX[k][1]}`}
						fill={C.cloudSimplex}
					/>
				))}
				{edges.map(([i, j], n) => (
					<line key={`e${n}`} x1={PX[i][0]} y1={PX[i][1]} x2={PX[j][0]} y2={PX[j][1]} stroke={C.cloudEdge} strokeWidth={1.3} />
				))}
				{/* the loops while they live */}
				{LOOPS.map((L, n) => {
					const [b, d] = L.pair;
					const life = Math.min(prog(eps, b, b + 0.08), 1 - prog(eps, d - 0.1, d));
					if (life <= 0) return null;
					return (
						<polygon
							key={`l${n}`}
							points={L.pts.map(([x, y]) => `${x},${y}`).join(' ')}
							fill="none"
							stroke={C.rose}
							strokeWidth={3}
							strokeLinejoin="round"
							opacity={0.9 * life}
							filter="url(#glowRose)"
						/>
					);
				})}
				{PX.map(([x, y], i) => (
					<circle key={`p${i}`} cx={x} cy={y} r={5.2} fill={C.cloudPoint} filter="url(#glow)" />
				))}

				{/* barcode */}
				<g style={enter(t, a + 0.25, 0.8, 10, 4)}>
					<text x={BX0} y={y0 - 20} fill={C.teal} fontFamily={F.ui} fontSize={17} fontWeight={600} letterSpacing="0.08em">
						H₀ · components
					</text>
					{H0.map(([b, d], i) => {
						const yy = y0 + i * (barH0 + gap0);
						const e = Math.min(eps, d);
						if (e <= b) return null;
						const done = eps >= d;
						return (
							<rect
								key={`h0${i}`}
								x={bx(b)}
								y={yy}
								width={Math.max(0, bx(e) - bx(b))}
								height={barH0}
								rx={barH0 / 2}
								fill={C.teal}
								opacity={done ? 0.45 : 0.95}
							/>
						);
					})}
					<text x={BX0} y={y1 - 22} fill={C.rose} fontFamily={F.ui} fontSize={17} fontWeight={600} letterSpacing="0.08em">
						H₁ · loops
					</text>
					{H1.map(([b, d], i) => {
						const yy = y1 + i * 20;
						const e = Math.min(eps, d);
						if (e <= b) return null;
						const done = eps >= d;
						return (
							<rect
								key={`h1${i}`}
								x={bx(b)}
								y={yy}
								width={Math.max(0, bx(e) - bx(b))}
								height={11}
								rx={5.5}
								fill={C.rose}
								opacity={done ? 0.6 : 1}
								filter="url(#glow)"
							/>
						);
					})}
					{/* axis */}
					{[0, 0.5, 1, 1.5].map((v) => (
						<g key={v}>
							<line x1={bx(v)} x2={bx(v)} y1={y1 + 56} y2={y1 + 64} stroke={C.inkFaint} strokeWidth={1} />
							<text x={bx(v)} y={y1 + 88} fill={C.inkFaint} fontFamily={F.ui} fontSize={16} textAnchor="middle">
								{v.toFixed(1)}
							</text>
						</g>
					))}
					<line x1={BX0} x2={BX0 + BW} y1={y1 + 56} y2={y1 + 56} stroke={C.line} strokeWidth={1} />
					<text x={BX0 + BW} y={y1 + 118} fill={C.inkFaint} fontFamily={F.ui} fontSize={16} textAnchor="end">
						scale ε
					</text>
					{/* the current scale */}
					<line x1={bx(eps)} x2={bx(eps)} y1={y0 - 8} y2={y1 + 56} stroke={C.goldBright} strokeWidth={1.4} opacity={0.75} />
					<text x={bx(eps)} y={y0 - 64} fill={C.goldBright} fontFamily={F.mono} fontSize={18} textAnchor="middle">
						ε = {eps.toFixed(2)}
					</text>
				</g>
			</svg>
			<div
				style={{
					position: 'absolute',
					top: 905,
					width: '100%',
					textAlign: 'center',
					fontFamily: F.body,
					fontStyle: 'italic',
					fontSize: 29,
					color: C.inkDim,
					...enter(t, T.shape - 0.2, 0.8, 10, 4)
				}}
			>
				Grow a ball around every point: loops are born, then fill in.
			</div>
			<div style={{ position: 'absolute', top: 958, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, T.shape + 0.1, 0.8, 8, 4) }}>
				<Cite size={15}>
					Persistent homology: {REF.elz2002}; {REF.carlsson2009}
				</Cite>
			</div>
		</AbsoluteFill>
	);
};
