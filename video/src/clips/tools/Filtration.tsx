/**
 * "Take a cloud of points, and grow a ball around each one … Long bars are the shape that stands
 * out; short bars are mostly noise." The Vietoris–Rips filtration of the landing page's cloud,
 * step by step, then replayed beside its barcode (persistence from the site's engine).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeInOut, easeOut, enter, lerp, clamp } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { P, H0, H1, D, complex, betti, LOOPS } from './cloud';
import { T } from './timeline';

/** piecewise-linear keyframes [time, value], eased between them */
function keys(t: number, k: [number, number][]) {
	if (t <= k[0][0]) return k[0][1];
	for (let i = 1; i < k.length; i++)
		if (t <= k[i][0]) return lerp(k[i - 1][1], k[i][1], easeInOut(clamp((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))));
	return k[k.length - 1][1];
}

// the first edge and the first triangle, to point at
const firstEdge = (() => {
	let best: [number, number] = [0, 1];
	for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) if (D[i][j] < D[best[0]][best[1]]) best = [i, j];
	return best;
})();
const firstTri = (() => {
	let best: [number, number, number] = [0, 1, 2],
		bv = Infinity;
	for (let i = 0; i < P.length; i++)
		for (let j = i + 1; j < P.length; j++)
			for (let k = j + 1; k < P.length; k++) {
				const v = Math.max(D[i][j], D[i][k], D[j][k]);
				if (v < bv) (bv = v), (best = [i, j, k]);
			}
	return best;
})();

const BX0 = 1080,
	BW = 660,
	EPS_AXIS = 1.95;
const bx = (v: number) => BX0 + (Math.min(v, EPS_AXIS) / EPS_AXIS) * BW;
const H0S = H0.slice().sort((a, b) => b[1] - a[1]);
const y0 = 318,
	barH0 = 5,
	gap0 = 3.2;
const y1 = y0 + H0S.length * (barH0 + gap0) + 64;
const BIG = H1[1];

export const Filtration: React.FC<{ t: number }> = ({ t }) => {
	const a = T.take - 0.35;
	const out = prog(t, T.finance - 0.55, T.finance + 0.1, ease);
	if (t < a || out >= 1) return null;

	// phase A: the cloud alone; phase B: replayed beside its barcode
	const toB = prog(t, T.ph - 0.55, T.ph + 0.35, easeInOut);
	const epsA = keys(t, [
		[T.ball - 0.3, 0],
		[T.each, 0.15],
		[T.two + 0.2, 0.15],
		[T.edge - 0.2, 0.2],
		[T.three + 0.2, 0.2],
		[T.triangle - 0.1, 0.462],
		[T.grow, 0.462],
		[T.merge + 0.5, 0.8],
		[T.open + 0.1, 0.8],
		[T.fillIn + 0.5, 1.85]
	]);
	const epsB = keys(t, [
		[T.ph + 0.3, 0],
		[T.born, BIG[0] + 0.01],
		[T.dies, BIG[1] + 0.005],
		[T.dies + 0.9, 1.85]
	]);
	const eps = toB > 0 ? lerp(epsA, epsB, prog(t, T.ph - 0.2, T.ph + 0.3)) : epsA;

	const SC = lerp(260, 178, toB);
	const CX = lerp(1060, 515, toB),
		CY = lerp(590, 585, toB);
	const px = (p: readonly [number, number]) => [CX + (p[0] + 0.33) * SC, CY - p[1] * SC] as const;
	const PX = P.map(px);
	const { edges, tris } = complex(eps);
	const { b0, b1 } = betti(eps);
	const r = (eps / 2) * SC;
	// once the balls cover the plane they say nothing more: let them recede
	const ballA = 1 - 0.8 * prog(eps, 0.95, 1.6);

	// callouts in phase A
	const edgeOn = Math.min(prog(t, T.edge - 0.1, T.edge + 0.4, easeOut), 1 - prog(t, T.three - 0.2, T.three + 0.2));
	const triOn = Math.min(prog(t, T.triangle - 0.1, T.triangle + 0.4, easeOut), 1 - prog(t, T.grow - 0.2, T.grow + 0.2));
	const [e1, e2] = firstEdge.map((i) => PX[i]);
	const tri = firstTri.map((i) => PX[i]);
	// the barcode's highlights in phase B
	const born = prog(t, T.born - 0.1, T.born + 0.4, easeOut);
	const dies = prog(t, T.dies - 0.1, T.dies + 0.4, easeOut);
	const long = prog(t, T.long, T.long + 0.6, easeOut);
	const short = prog(t, T.short, T.short + 0.6, easeOut);
	const isLong = (b: number, d: number) => d - b >= 0.5;
	const barOpacity = (b: number, d: number, alive: boolean) => {
		const base = alive ? 0.95 : 0.5;
		return isLong(b, d) ? base + (1 - base) * long : base * (1 - 0.7 * short);
	};

	return (
		<AbsoluteFill style={{ opacity: prog(t, a, a + 0.6) * (1 - out), filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					{toB < 0.5 ? 'The Vietoris–Rips filtration' : 'Persistent homology'}
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<defs>
					<filter id="glowT" x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur stdDeviation="3.2" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
					<filter id="glowRoseT" x="-20%" y="-20%" width="140%" height="140%">
						<feGaussianBlur stdDeviation="6" result="b" />
						<feMerge>
							<feMergeNode in="b" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>
				</defs>
				{/* the union of the balls and of the triangles, each drawn as one translucent layer, so
				    overlaps do not pile up */}
				<g opacity={0.085 * ballA}>
					{PX.map(([x, y], i) => (
						<circle key={`b${i}`} cx={x} cy={y} r={r} fill={C.gold} />
					))}
				</g>
				<g opacity={0.22 * ballA}>
					{PX.map(([x, y], i) => (
						<circle key={`bo${i}`} cx={x} cy={y} r={r} fill="none" stroke={C.gold} strokeWidth={1} />
					))}
				</g>
				<g opacity={0.16}>
					{tris.map(([i, j, k], n) => (
						<polygon key={`t${n}`} points={`${PX[i][0]},${PX[i][1]} ${PX[j][0]},${PX[j][1]} ${PX[k][0]},${PX[k][1]}`} fill={C.teal} stroke={C.teal} strokeWidth={0.5} />
					))}
				</g>
				{edges.map(([i, j], n) => (
					<line key={`e${n}`} x1={PX[i][0]} y1={PX[i][1]} x2={PX[j][0]} y2={PX[j][1]} stroke={C.cloudEdge} strokeWidth={1.4} />
				))}
				{/* the first edge and the first triangle, while the narration names them */}
				{edgeOn > 0 && (
					<g opacity={edgeOn}>
						<line x1={e1[0]} y1={e1[1]} x2={e2[0]} y2={e2[1]} stroke={C.goldBright} strokeWidth={3.2} filter="url(#glowT)" />
						<Callout x={(e1[0] + e2[0]) / 2} y={(e1[1] + e2[1]) / 2} dx={70} dy={-120} label="two balls meet: an edge" />
					</g>
				)}
				{triOn > 0 && (
					<g opacity={triOn}>
						<polygon points={tri.map(([x, y]) => `${x},${y}`).join(' ')} fill="rgba(244, 215, 156, 0.6)" stroke={C.goldBright} strokeWidth={2.6} strokeLinejoin="round" filter="url(#glowT)" />
						<Callout x={(tri[0][0] + tri[1][0] + tri[2][0]) / 3} y={(tri[0][1] + tri[1][1] + tri[2][1]) / 3} dx={-120} dy={170} label="three points all joined: a triangle" />
					</g>
				)}
				{/* the loops while they live */}
				{LOOPS.map((L, n) => {
					const [b, d] = L.pair;
					// in the first pass, the loops are shown from the word "loops" on
					const named = Math.max(toB, prog(t, T.loops - 0.25, T.loops + 0.35));
					const life = Math.min(prog(eps, b, b + 0.06), 1 - prog(eps, d - 0.1, d)) * named;
					if (life <= 0) return null;
					return (
						<polygon
							key={`l${n}`}
							points={L.ids.map((i) => `${PX[i][0]},${PX[i][1]}`).join(' ')}
							fill="none"
							stroke={C.rose}
							strokeWidth={3}
							strokeLinejoin="round"
							opacity={0.9 * life}
							filter="url(#glowRoseT)"
						/>
					);
				})}
				{PX.map(([x, y], i) => {
					const u = prog(t, T.take - 0.25 + 0.022 * i, T.take + 0.25 + 0.022 * i, easeOut);
					return <circle key={`p${i}`} cx={x} cy={y} r={5.6 * u} fill={C.cloudPoint} filter="url(#glowT)" />;
				})}

				{/* the barcode, in phase B */}
				{toB > 0 && (
					<g opacity={toB}>
						<text x={BX0} y={y0 - 22} fill={C.teal} fontFamily={F.ui} fontSize={18} fontWeight={600} letterSpacing="0.08em">
							H₀ · components
						</text>
						{H0S.map(([b, d], i) => {
							const yy = y0 + i * (barH0 + gap0);
							const e = Math.min(eps, d);
							if (e <= b) return null;
							const inf = !Number.isFinite(d);
							return (
								<rect
									key={`h0${i}`}
									x={bx(b)}
									y={yy}
									width={Math.max(0, bx(e) - bx(b))}
									height={barH0}
									rx={barH0 / 2}
									fill={C.teal}
									opacity={barOpacity(b, inf ? 99 : d, eps < d)}
								/>
							);
						})}
						<text x={BX0} y={y1 - 24} fill={C.rose} fontFamily={F.ui} fontSize={18} fontWeight={600} letterSpacing="0.08em">
							H₁ · loops
						</text>
						{H1.map(([b, d], i) => {
							const yy = y1 + i * 22;
							const e = Math.min(eps, d);
							if (e <= b) return null;
							return (
								<rect
									key={`h1${i}`}
									x={bx(b)}
									y={yy}
									width={Math.max(0, bx(e) - bx(b))}
									height={12}
									rx={6}
									fill={C.rose}
									opacity={barOpacity(b, d, eps < d)}
									filter="url(#glowT)"
								/>
							);
						})}
						{/* born and dies, on the big loop's bar */}
						{[
							{ v: BIG[0], on: born, label: 'born' },
							{ v: BIG[1], on: dies, label: 'dies' }
						].map(({ v, on, label }) =>
							on > 0 ? (
								<g key={label} opacity={on}>
									<line x1={bx(v)} x2={bx(v)} y1={y1 + 22 - 10} y2={y1 + 92} stroke={C.goldBright} strokeWidth={1.4} strokeDasharray="3 4" />
									<text x={bx(v)} y={y1 + 120} fill={C.goldBright} fontFamily={F.ui} fontSize={19} fontWeight={600} textAnchor="middle" letterSpacing="0.06em">
										{label}
									</text>
									<text x={bx(v)} y={y1 + 144} fill={C.inkDim} fontFamily={F.mono} fontSize={16} textAnchor="middle">
										ε = {v.toFixed(2)}
									</text>
								</g>
							) : null
						)}
						{/* shape and noise */}
						{long > 0 && (
							<text x={bx(BIG[1]) + 26} y={y1 + 30} fill={C.rose} fontFamily={F.elegant} fontStyle="italic" fontSize={32} opacity={long}>
								shape
							</text>
						)}
						{short > 0 && (
							<text x={bx(0.56) + 24} y={y0 + 190} fill={C.inkDim} fontFamily={F.elegant} fontStyle="italic" fontSize={32} opacity={short}>
								noise
							</text>
						)}
						{/* axis and the current scale */}
						<line x1={BX0} x2={BX0 + BW} y1={y1 + 62} y2={y1 + 62} stroke={C.line} strokeWidth={1} />
						{[0, 0.5, 1, 1.5].map((v) => (
							<g key={v}>
								<line x1={bx(v)} x2={bx(v)} y1={y1 + 62} y2={y1 + 70} stroke={C.inkFaint} strokeWidth={1} />
								<text x={bx(v)} y={y1 + 92} fill={C.inkFaint} fontFamily={F.ui} fontSize={16} textAnchor="middle" opacity={1 - born}>
									{v.toFixed(1)}
								</text>
							</g>
						))}
						<text x={BX0 + BW} y={y1 + 92} fill={C.inkFaint} fontFamily={F.ui} fontSize={16} textAnchor="end" opacity={1 - born}>
							scale ε
						</text>
						<line x1={bx(eps)} x2={bx(eps)} y1={y0 - 8} y2={y1 + 62} stroke={C.goldBright} strokeWidth={1.4} opacity={0.75} />
					</g>
				)}
			</svg>
			{/* scale and Betti numbers: a column at the left, then a row above the barcode */}
			<div
				style={{
					position: 'absolute',
					left: 150,
					top: 400,
					display: 'grid',
					gap: 16,
					fontFamily: F.ui,
					opacity: prog(t, T.ball - 0.2, T.ball + 0.5) * (1 - prog(t, T.ph - 0.6, T.ph - 0.2))
				}}
			>
				<div style={{ fontFamily: F.mono, fontSize: 26, color: C.goldBright, marginBottom: 6 }}>ε = {eps.toFixed(2)}</div>
				<Count label={b0 === 1 ? 'component' : 'components'} n={b0} color={C.teal} on={prog(t, T.grow - 0.3, T.grow + 0.4)} />
				<Count label={b1 === 1 ? 'loop' : 'loops'} n={b1} color={C.rose} on={prog(t, T.grow - 0.1, T.grow + 0.6)} />
			</div>
			<div
				style={{
					position: 'absolute',
					left: BX0,
					top: 196,
					display: 'flex',
					alignItems: 'baseline',
					gap: 34,
					fontFamily: F.ui,
					opacity: prog(t, T.ph - 0.1, T.ph + 0.4)
				}}
			>
				<div style={{ fontFamily: F.mono, fontSize: 24, color: C.goldBright, width: 150 }}>ε = {eps.toFixed(2)}</div>
				<Count label={b0 === 1 ? 'component' : 'components'} n={b0} color={C.teal} on={1} />
				<Count label={b1 === 1 ? 'loop' : 'loops'} n={b1} color={C.rose} on={1} />
			</div>
			<div style={{ position: 'absolute', top: 975, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, T.ph + 0.4, 0.8, 8, 4) }}>
				<Cite size={15}>
					Persistent homology: {REF.elz2002}; {REF.zomorodian2005}
				</Cite>
			</div>
		</AbsoluteFill>
	);
};

const Count: React.FC<{ label: string; n: number; color: string; on: number }> = ({ label, n, color, on }) => (
	<div style={{ display: 'flex', alignItems: 'baseline', gap: 12, opacity: on }}>
		<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 44, color, width: 52, textAlign: 'right' }}>{n}</span>
		<span style={{ fontSize: 17, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.inkDim }}>{label}</span>
	</div>
);

/** a label on a leader line; it reads away from the point, to the right or (dx < 0) to the left */
const Callout: React.FC<{ x: number; y: number; dx: number; dy: number; label: string }> = ({ x, y, dx, dy, label }) => (
	<g>
		<circle cx={x} cy={y} r={3} fill={C.goldBright} />
		<path d={`M ${x} ${y} L ${x + dx * 0.4} ${y + dy} L ${x + dx} ${y + dy}`} fill="none" stroke={C.goldBright} strokeWidth={1.2} opacity={0.8} />
		<text x={x + dx + (dx < 0 ? -10 : 10)} y={y + dy + 6} fill={C.ink} fontFamily={F.ui} fontSize={20} letterSpacing="0.02em" textAnchor={dx < 0 ? 'end' : 'start'}>
			{label}
		</text>
	</g>
);
