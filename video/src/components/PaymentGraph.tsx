/**
 * The Study 5 playground's toy payment window (src/lib/aml/world.ts, seed 8) with a planted
 * ring of five accounts, drawn as on the site's RingGraph: ordinary transfers as faint gold
 * lines, the ring's transfers as rose arcs, with money flowing round the ring.
 */
import React from 'react';
import { C } from '../theme';
import data from '../data/intro.json';

const A = data.payments.accounts as { kind: string; xy: [number, number] }[];
const TR = data.payments.transfers as { s: number; d: number; amt: number; ring: number }[];
const MEMBERS = new Set(data.payments.members as number[]);
// arcs bend away from the centroid of the ring's members
const CENTRE = (() => {
	const m = data.payments.members as number[];
	const xy = m.map((i) => (data.payments.accounts[i].xy as [number, number]));
	return [xy.reduce((s, p) => s + p[0], 0) / m.length, xy.reduce((s, p) => s + p[1], 0) / m.length] as [number, number];
})();

export const RING_CENTRE = CENTRE;
export const ACCOUNTS = A;
export const RING_MEMBERS = data.payments.members as number[];
export { arc, qp };

/** quadratic arc from a to b, bent away from the ring's centre */
function arc(a: [number, number], b: [number, number], bend: number, centre: [number, number]) {
	const mx = (a[0] + b[0]) / 2,
		my = (a[1] + b[1]) / 2;
	let nx = mx - centre[0],
		ny = my - centre[1];
	const h = Math.hypot(nx, ny) || 1;
	nx /= h;
	ny /= h;
	const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
	const c: [number, number] = [mx + nx * bend * len, my + ny * bend * len];
	return { a, b, c };
}
const qp = (q: ReturnType<typeof arc>, u: number): [number, number] => {
	const v = 1 - u;
	return [
		v * v * q.a[0] + 2 * v * u * q.c[0] + u * u * q.b[0],
		v * v * q.a[1] + 2 * v * u * q.c[1] + u * u * q.b[1]
	];
};

export const PaymentGraph: React.FC<{
	t: number;
	/** px per unit of the [-1, 1] layout */
	scale: number;
	/** where the layout's origin goes, in px */
	cx: number;
	cy: number;
	/** 0–1: how much of the graph has appeared */
	reveal: number;
	/** 0–1: emphasis on the ring (ordinary transfers fade) */
	focus?: number;
	/** mark sizes multiply by this */
	mark?: number;
	/** leave the ring out (the finale draws it itself) */
	hideRing?: boolean;
	id: string;
}> = ({ t, scale, cx, cy, reveal, focus = 0, mark = 1, hideRing = false, id }) => {
	const P = (xy: [number, number]): [number, number] => [cx + xy[0] * scale, cy + xy[1] * scale];
	const ring = TR.filter((e) => e.ring);
	const ord = TR.filter((e) => !e.ring);
	const ordOpacity = (1 - 0.75 * focus) * Math.min(1, reveal * 1.6);
	const ringReveal = Math.max(0, Math.min(1, (reveal - 0.35) / 0.65));
	return (
		<g>
			<defs>
				<filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation={3 * mark} result="b" />
					<feMerge>
						<feMergeNode in="b" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
			</defs>
			<g opacity={ordOpacity}>
				{ord.map((e, i) => {
					const a = P(A[e.s].xy),
						b = P(A[e.d].xy);
					return (
						<line key={i} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={C.graphEdge} strokeWidth={0.9 * mark} />
					);
				})}
			</g>
			<g>
				{!hideRing && ring.map((e, i) => {
					const q = arc(P(A[e.s].xy), P(A[e.d].xy), 0.16, P(CENTRE));
					const u = Math.max(0, Math.min(1, ringReveal * ring.length - i));
					if (u <= 0) return null;
					// draw the arc up to u
					const steps = 24;
					const pts: string[] = [];
					for (let k = 0; k <= steps; k++) {
						const p = qp(q, (k / steps) * u);
						pts.push(`${p[0].toFixed(2)},${p[1].toFixed(2)}`);
					}
					// arrowhead near the end
					const tip = qp(q, 0.86),
						back = qp(q, 0.8);
					const ang = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
					const s = 7 * mark;
					return (
						<g key={i}>
							<polyline points={pts.join(' ')} fill="none" stroke={C.rose} strokeWidth={2.2 * mark} strokeLinecap="round" />
							{u > 0.9 && (
								<path
									d={`M ${tip[0] + Math.cos(ang) * s} ${tip[1] + Math.sin(ang) * s} L ${tip[0] + Math.cos(ang + 2.5) * s} ${tip[1] + Math.sin(ang + 2.5) * s} L ${tip[0] + Math.cos(ang - 2.5) * s} ${tip[1] + Math.sin(ang - 2.5) * s} Z`}
									fill={C.rose}
								/>
							)}
							{/* money moving round the ring */}
							{ringReveal >= 1 &&
								[0, 1, 2].map((k) => {
									const v = (t * 0.55 + k / 3 + i * 0.13) % 1;
									const p = qp(q, v);
									return (
										<circle key={k} cx={p[0]} cy={p[1]} r={3.4 * mark} fill={C.goldBright} filter={`url(#${id}-glow)`} opacity={0.95} />
									);
								})}
						</g>
					);
				})}
			</g>
			<g opacity={Math.min(1, reveal * 1.4)}>
				{A.map((a, i) => {
					const [x, y] = P(a.xy);
					if (MEMBERS.has(i))
						return hideRing ? null : (
							<circle key={i} cx={x} cy={y} r={6 * mark} fill={C.rose} stroke={C.bg0} strokeWidth={1.4 * mark} filter={`url(#${id}-glow)`} />
						);
					if (a.kind === 'person')
						return <circle key={i} cx={x} cy={y} r={2.8 * mark} fill={C.inkFaint} opacity={1 - 0.5 * focus} />;
					return (
						<circle
							key={i}
							cx={x}
							cy={y}
							r={(a.kind === 'supplier' ? 5.6 : 4.6) * mark}
							fill={C.bg1}
							stroke={C.inkDim}
							strokeWidth={1.1 * mark}
							opacity={1 - 0.5 * focus}
						/>
					);
				})}
			</g>
		</g>
	);
};
