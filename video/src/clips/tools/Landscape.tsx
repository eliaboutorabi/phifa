/**
 * "In finance, the bars are usually summed up in one number: the norm of a persistence landscape.
 * We show that this norm is simply a power sum of the bar lengths. Double the spread of a cloud,
 * and its L1 norm grows four times." The two H1 bars become tents, the tents a landscape, and the
 * cloud is doubled: Proposition 1 of the paper, computed by the site's engine.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeInOut, easeOut, enter, lerp } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { TeX } from '../../components/TeX';
import { REF } from '../../refs';
import data from '../../data/tools.json';
import { P, H1 } from './cloud';
import { T } from './timeline';

const L = data.landscape;
const X0 = 170,
	U = 272,
	BASE = 800;
const X = (v: number) => X0 + v * U;
const AXIS = 3.6;

export const Landscape: React.FC<{ t: number }> = ({ t }) => {
	const a = T.finance - 0.35;
	const out = prog(t, T.gaussian - 0.6, T.gaussian + 0.05, ease);
	if (t < a || out >= 1) return null;

	const fold = prog(t, T.norm - 0.2, T.landscape + 0.3, easeInOut); // bars fall and become tents
	const layer = prog(t, T.landscape, T.landscape + 0.9, easeOut); // the landscape's layers
	const c = lerp(1, 2, prog(t, T.double + 0.2, T.four + 0.2, easeInOut)); // the cloud's spread
	const bars = H1.map(([b, d]) => [b * c, d * c] as [number, number]);
	const tents = bars.map(([b, d]) => ({ b, d, m: (b + d) / 2, h: ((d - b) / 2) * prog(fold, 0.45, 1) }));
	// the landscape's first two layers, sampled on the axis
	const xs = Array.from({ length: 361 }, (_, i) => (AXIS * i) / 360);
	const tent = (q: (typeof tents)[number], x: number) => Math.max(0, Math.min(x - q.b, q.d - x, q.h));
	const l1 = xs.map((x) => Math.max(...tents.map((q) => tent(q, x))));
	const l2 = xs.map((x) => {
		const v = tents.map((q) => tent(q, x)).sort((p, q) => q - p);
		return v[1] ?? 0;
	});
	const path = (ys: number[]) => xs.map((x, i) => `${i ? 'L' : 'M'} ${X(x).toFixed(1)} ${(BASE - ys[i] * U).toFixed(1)}`).join(' ');
	/** the layer's line only where it is above the axis */
	const above = (ys: number[]) => {
		let d = '',
			on = false;
		xs.forEach((x, i) => {
			const lift = ys[i] > 1e-4 || (i > 0 && ys[i - 1] > 1e-4) || (i < xs.length - 1 && ys[i + 1] > 1e-4);
			if (lift) {
				d += `${on ? 'L' : 'M'} ${X(x).toFixed(1)} ${(BASE - ys[i] * U).toFixed(1)} `;
				on = true;
			} else on = false;
		});
		return d;
	};
	const area = (ys: number[]) => `${path(ys)} L ${X(AXIS)} ${BASE} L ${X(0)} ${BASE} Z`;
	const norm = L.norm * c * c;

	return (
		<AbsoluteFill style={{ opacity: prog(t, a, a + 0.6) * (1 - out), filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Persistence landscapes
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{/* the bars, falling onto the axis */}
				{bars.map(([b, d], i) => {
					const y = lerp(560 + 40 * i, BASE, prog(fold, 0, 0.5));
					return <rect key={i} x={X(b)} y={y - 6} width={X(d) - X(b)} height={12} rx={6} fill={C.rose} opacity={lerp(1, 0.75, fold)} />;
				})}
				{/* tents */}
				{tents.map((q, i) =>
					q.h > 0 ? (
						<path
							key={`t${i}`}
							d={`M ${X(q.b)} ${BASE} L ${X(q.m)} ${BASE - q.h * U} L ${X(q.d)} ${BASE} Z`}
							fill="none"
							stroke={C.rose}
							strokeWidth={1.4}
							strokeDasharray="5 5"
							opacity={0.8 * (1 - 0.5 * layer)}
						/>
					) : null
				)}
				{/* the landscape: λ1 and λ2, with the area that is the L1 norm */}
				<g opacity={layer}>
					<defs>
						<linearGradient id="l1fill" x1="0" x2="0" y1="0" y2="1">
							<stop offset="0" stopColor={C.goldBright} stopOpacity={0.3} />
							<stop offset="1" stopColor={C.goldBright} stopOpacity={0.04} />
						</linearGradient>
					</defs>
					<path d={area(l1)} fill="url(#l1fill)" />
					<path d={area(l2)} fill="rgba(95, 214, 207, 0.22)" />
					<path d={above(l1)} fill="none" stroke={C.goldBright} strokeWidth={2.6} strokeLinejoin="round" />
					<path d={above(l2)} fill="none" stroke={C.teal} strokeWidth={2.2} strokeLinejoin="round" />
					<text x={X(tents[1].m) + 14} y={BASE - tents[1].h * U - 10} fill={C.goldBright} fontFamily={F.body} fontStyle="italic" fontSize={30}>
						λ₁
					</text>
					{(() => {
						const i = l2.indexOf(Math.max(...l2));
						return l2[i] > 0.02 ? (
							// right of λ2's peak, between its falling edge and λ1's rising one, clear of both lines
							<text x={X(xs[i]) + 26} y={BASE - l2[i] * U + 8} fill={C.teal} fontFamily={F.body} fontStyle="italic" fontSize={24}>
								λ₂
							</text>
						) : null;
					})()}
				</g>
				{/* axis */}
				<line x1={X(0)} x2={X(AXIS)} y1={BASE} y2={BASE} stroke={C.line} strokeWidth={1.2} />
				{[0, 1, 2, 3].map((v) => (
					<g key={v}>
						<line x1={X(v)} x2={X(v)} y1={BASE} y2={BASE + 8} stroke={C.inkFaint} />
						<text x={X(v)} y={BASE + 34} fill={C.inkFaint} fontFamily={F.ui} fontSize={17} textAnchor="middle">
							{v}
						</text>
					</g>
				))}
				<text x={X(AXIS)} y={BASE + 34} fill={C.inkFaint} fontFamily={F.ui} fontSize={17} textAnchor="end">
					scale
				</text>
				<text x={X(0)} y={566} fill={C.rose} fontFamily={F.ui} fontSize={18} fontWeight={600} letterSpacing="0.08em" opacity={1 - fold}>
					H₁ bars
				</text>
			</svg>
			{/* the identity */}
			<div style={{ position: 'absolute', left: 1225, top: 300, width: 600 }}>
				<div style={enter(t, T.show - 0.1, 0.8, 14, 6)}>
					<TeX tex={String.raw`\|\lambda\|_1 \;=\; \tfrac14 \sum_i \,(d_i - b_i)^2`} size={50} />
				</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 27, color: C.inkDim, marginTop: 22, lineHeight: 1.35, ...enter(t, T.power - 0.1, 0.8, 10, 4) }}>
					a power sum of the bar lengths
				</div>
				<Cite size={15} style={{ marginTop: 16, ...enter(t, T.power + 0.3, 0.8, 8, 4) }}>
					Proposition 1 of this paper; landscapes: {REF.bubenik2015}
				</Cite>
				{/* the doubled cloud and its norm */}
				<div style={{ marginTop: 56, display: 'flex', alignItems: 'center', gap: 34, ...enter(t, T.double - 0.1, 0.7, 10, 4) }}>
					<svg width={190} height={150} style={{ overflow: 'visible' }}>
						{P.map(([x, y], i) => (
							<circle key={i} cx={95 + (x + 0.33) * 23 * c} cy={75 - y * 23 * c} r={2.6} fill={C.cloudPoint} />
						))}
					</svg>
					<div style={{ fontFamily: F.ui }}>
						<div style={{ fontSize: 16, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.inkFaint }}>spread × {c.toFixed(2)}</div>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 58, color: C.goldBright, lineHeight: 1.1 }}>
							<TeX tex={String.raw`\|\lambda\|_1`} size={40} color={C.goldBright} /> = {norm.toFixed(2)}
						</div>
						<div style={{ fontSize: 22, color: C.ink, marginTop: 4, opacity: prog(t, T.four - 0.1, T.four + 0.4) }}>
							= {L.ratio.toFixed(0)} × {L.norm.toFixed(2)}
						</div>
					</div>
				</div>
				<div style={{ marginTop: 40, ...enter(t, T.whatever - 0.1, 0.8, 10, 4) }}>
					<TeX tex={String.raw`X \mapsto cX \;\;\Longrightarrow\;\; \|\lambda\|_1 \mapsto c^2\,\|\lambda\|_1`} size={30} color={C.ink} />
					<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 25, color: C.inkDim, marginTop: 14, ...enter(t, T.volatility - 0.1, 0.8, 8, 4) }}>
						so volatility alone raises the norm
					</div>
				</div>
			</div>
		</AbsoluteFill>
	);
};
