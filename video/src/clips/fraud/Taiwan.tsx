/**
 * Study 3 on one stage, from "At first, both maps look like discoveries" to the fair null.
 *
 * The 6,819 Taiwanese firms on the first two principal axes of their five ranks (failures in rose).
 * The stage zooms into one failed firm and its ten nearest neighbours; the firms then condense into
 * the balls of the Ball Mapper graph (eps = 0.15), placed on the same axes and coloured by their
 * failure rate, beside the fraud atlas of Study 2; the danger zone's balls are ringed; and the
 * firms return, coloured by the linear score, while the failure labels are shuffled twice among
 * firms with nearly the same score.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F, ramp } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter, lerp, clamp } from '../../lib/anim';
import { Eyebrow, Cite, panelStyle } from '../../components/ui';
import { CanvasLayer, rgba } from '../../components/CanvasLayer';
import { REF } from '../../refs';
import { T } from './timeline';
import { D, sx, sy, pct } from './data';

const TW = D.tw;
const P = TW.xy;
const EX = TW.example;
const B = D.balls;
const FM = D.fraudMap;
const FMAX = Math.max(...FM.size);
const ZB = D.zoneBalls;
const ZSET = new Set(ZB.id);
const THIRD = ZB.rate.filter((r) => r >= 1 / 3 - 1e-9).length;
// failures in each of the 100 equal-count bins of the score (no shuffle changes these)
const BINS = Array.from({ length: 100 }, () => 0);
TW.srank.forEach((r, i) => {
	if (TW.y[i]) BINS[Math.min(99, Math.floor((r - 1e-9) * 100))]++;
});
const BMAX = Math.max(...BINS);
const FAILED = TW.y.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);

// the zone balls as a dot plot of their failure rates (2.5-point bins, stacked)
const STRIP = (() => {
	const order = ZB.rate.map((r, k) => k).sort((a, b) => ZB.rate[a] - ZB.rate[b]);
	const h: Record<number, number> = {};
	return order.map((k) => {
		const bin = Math.round(ZB.rate[k] / 0.025);
		h[bin] = (h[bin] ?? 0) + 1;
		return { k, bin, level: h[bin] - 1 };
	});
})();

const SCORE_LO = [43, 58, 99],
	SCORE_HI = [244, 215, 156];
const scoreCol = (u: number, a: number) => {
	const c = SCORE_LO.map((v, k) => Math.round(v + (SCORE_HI[k] - v) * Math.pow(u, 1.4)));
	return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
};

// the stage's frame, and the fraud atlas's
const L = 130,
	R = 970,
	TOP = 228,
	BOT = 930;
const FX = 1110,
	FY = 262,
	FU = 560;

export const Taiwan: React.FC<{ t: number }> = ({ t }) => {
	const a = T.first - 0.5;
	const out = prog(t, T.disappears - 0.7, T.disappears - 0.1, ease);
	if (t < a || out >= 1) return null;

	// --- phases
	const pointsOn = prog(t, a, a + 1.6);
	const zin = prog(t, T.ten - 0.3, T.ten + 1.3, easeInOut);
	const zout = prog(t, T.graph - 1.0, T.graph + 0.3, easeInOut);
	const zoom = zin * (1 - zout);
	const Z = 1 + 3 * zoom;
	const exOn = prog(t, T.ten + 0.2, T.ten + 0.9) * (1 - prog(t, T.graph - 1.2, T.graph - 0.6));
	const lines = prog(t, T.ten + 0.8, T.ten + 2.6, easeInOut);
	const pulse = prog(t, T.twentyTwo - 0.2, T.twentyTwo + 0.6, easeOut);
	const ballsOn = prog(t, T.graph - 0.3, T.graph + 1.4) * (1 - prog(t, T.smooth - 0.6, T.smooth + 0.4));
	const fraudOn = prog(t, T.fraudToo - 0.3, T.fraudToo + 1.2) * (1 - prog(t, T.zone - 0.8, T.zone - 0.1));
	const zoneOn = prog(t, T.zone - 0.2, T.zone + 0.9, easeOut);
	const emptyOn = prog(t, T.none - 0.3, T.none + 0.5) * (1 - prog(t, T.smooth - 0.6, T.smooth));
	const thirdOn = prog(t, T.third - 0.3, T.third + 0.5) * (1 - prog(t, T.smooth - 0.6, T.smooth));
	const back = prog(t, T.smooth - 0.5, T.smooth + 0.9);
	const s1 = prog(t, T.fairNull + 1.6, T.fairNull + 3.1, easeInOut);
	const s2 = prog(t, T.same - 0.6, T.same + 0.9, easeInOut);
	const pointsDim = lerp(1, 0.12, ballsOn) * (1 - out);

	// --- the zoom: the example firm slides to the stage's centre as the scale grows
	const ex = P[EX.i];
	const ecx = lerp(sx(ex[0]), 560, zoom),
		ecy = lerp(sy(ex[1]), 570, zoom);
	const X = (x: number) => ecx + (sx(x) - sx(ex[0])) * Z;
	const Y = (y: number) => ecy + (sy(y) - sy(ex[1])) * Z;
	const edge = (x: number, y: number) => clamp((x - L) / 40) * clamp((R - x) / 40) * clamp((y - TOP) / 40) * clamp((BOT - y) / 40);

	const draw = (ctx: CanvasRenderingContext2D) => {
		// the firms
		if (pointsDim > 0.01) {
			for (let i = 0; i < P.length; i++) {
				const [x0, y0] = P[i];
				const x = X(x0),
					y = Y(y0);
				const e = edge(x, y);
				const u = clamp(pointsOn * 1.6 - x0 * 0.6);
				if (e <= 0 || u <= 0) continue;
				const al = e * u * pointsDim;
				ctx.fillStyle = back > 0 ? (back >= 1 ? scoreCol(TW.srank[i], 0.62 * al) : mixCol(i, al)) : rgba(C.cloudPoint, (0.3 + 0.2 * zoom) * al);
				ctx.beginPath();
				ctx.arc(x, y, back > 0 ? 1.7 : 1.5 + 0.7 * zoom, 0, Math.PI * 2);
				ctx.fill();
			}
		}
		// the Ball Mapper graph
		if (ballsOn > 0.01) {
			ctx.lineWidth = 0.6;
			ctx.strokeStyle = rgba(C.gold, 0.13 * ballsOn * (1 - 0.6 * zoneOn));
			ctx.beginPath();
			for (const [p, q] of B.links) {
				ctx.moveTo(sx(B.xy[p][0]), sy(B.xy[p][1]));
				ctx.lineTo(sx(B.xy[q][0]), sy(B.xy[q][1]));
			}
			ctx.stroke();
			const order = B.rate.map((r, k) => k).sort((p, q) => B.rate[p] - B.rate[q]);
			for (const k of order) {
				const [x0, y0] = B.xy[k];
				const u = clamp(ballsOn * 1.5 - x0 * 0.5);
				if (u <= 0) continue;
				const inZone = B.zone[k] === 1;
				const al = u * (inZone ? 1 : 1 - 0.8 * zoneOn);
				const r = 1.3 + Math.sqrt(B.size[k]) * 0.95;
				ctx.fillStyle = rgba(ramp(B.rate[k] / 0.3), 0.92 * al);
				ctx.beginPath();
				ctx.arc(sx(x0), sy(y0), r, 0, Math.PI * 2);
				ctx.fill();
				if (inZone && zoneOn > 0) {
					const zr = B.rate[k];
					const hl = zr === 0 ? emptyOn : zr >= 1 / 3 - 1e-9 ? thirdOn : 0;
					ctx.lineWidth = 1.2 + 0.8 * hl;
					ctx.strokeStyle = hl > 0 ? rgba(zr === 0 ? C.teal : C.rose, (0.5 + 0.5 * hl) * zoneOn * u) : rgba(C.goldBright, 0.7 * zoneOn * u);
					ctx.beginPath();
					ctx.arc(sx(x0), sy(y0), r + 3 + 1.5 * hl, 0, Math.PI * 2);
					ctx.stroke();
				}
			}
		}
		// the failure labels: on their firms, then shuffled within score bins
		const labDim = lerp(1, 0.15, ballsOn) * (1 - out);
		if (labDim > 0.01) {
			const moves = s2 > 0 ? D.shuffles[1] : D.shuffles[0];
			const u = s2 > 0 ? s2 : s1;
			const pts: [number, number, number, number][] = s1 > 0 ? moves.map(([i, j]) => [P[i][0], P[i][1], P[j][0], P[j][1]]) : FAILED.map((i) => [P[i][0], P[i][1], P[i][0], P[i][1]]);
			for (const [xa, ya, xb, yb] of pts) {
				const x = X(lerp(xa, xb, u)),
					y = Y(lerp(ya, yb, u));
				const e = edge(x, y);
				const v = clamp(pointsOn * 1.6 - xa * 0.6);
				if (e <= 0 || v <= 0) continue;
				// a short trail while the label moves
				if (u > 0 && u < 1) {
					ctx.strokeStyle = rgba(C.rose, 0.35 * e * labDim);
					ctx.lineWidth = 1;
					ctx.beginPath();
					ctx.moveTo(X(lerp(xa, xb, Math.max(0, u - 0.25))), Y(lerp(ya, yb, Math.max(0, u - 0.25))));
					ctx.lineTo(x, y);
					ctx.stroke();
				}
				ctx.fillStyle = rgba(C.rose, 0.92 * e * v * labDim);
				ctx.beginPath();
				ctx.arc(x, y, 2.5, 0, Math.PI * 2);
				ctx.fill();
			}
		}
		// the example and its ten nearest neighbours
		if (exOn > 0) {
			const x0 = X(ex[0]),
				y0 = Y(ex[1]);
			EX.nn.forEach((j, m) => {
				const u = clamp(lines * 1.6 - m * 0.06);
				if (u <= 0) return;
				const x1 = X(P[j][0]),
					y1 = Y(P[j][1]);
				const failed = EX.failed[m] === 1;
				ctx.strokeStyle = rgba(failed ? C.rose : C.ink, (failed ? 0.8 : 0.5) * exOn);
				ctx.lineWidth = failed ? 1.6 : 1.1;
				ctx.beginPath();
				ctx.moveTo(x0, y0);
				ctx.lineTo(lerp(x0, x1, u), lerp(y0, y1, u));
				ctx.stroke();
				if (u >= 1) {
					ctx.strokeStyle = rgba(failed ? C.rose : C.inkDim, exOn * (failed ? 1 : 0.7));
					ctx.lineWidth = failed ? 1.8 : 1.2;
					ctx.beginPath();
					ctx.arc(x1, y1, (failed ? 7 + 4 * pulse * (1 - pulse) * 4 : 6), 0, Math.PI * 2);
					ctx.stroke();
				}
			});
			ctx.strokeStyle = rgba(C.goldBright, exOn);
			ctx.lineWidth = 2;
			ctx.beginPath();
			ctx.arc(x0, y0, 10, 0, Math.PI * 2);
			ctx.stroke();
		}
		// the fraud atlas (Study 2)
		if (fraudOn > 0.01) {
			const fx = (x: number) => FX + x * FU,
				fy = (y: number) => FY + y * FU;
			ctx.lineWidth = 0.5;
			ctx.strokeStyle = rgba(C.gold, 0.045 * fraudOn);
			ctx.beginPath();
			for (const [p, q] of FM.links) {
				ctx.moveTo(fx(FM.xy[p][0]), fy(FM.xy[p][1]));
				ctx.lineTo(fx(FM.xy[q][0]), fy(FM.xy[q][1]));
			}
			ctx.stroke();
			const order = FM.rate.map((r, k) => k).sort((p, q) => FM.rate[p] - FM.rate[q]);
			for (const k of order) {
				const u = clamp(fraudOn * 1.5 - FM.xy[k][0] * 0.5);
				ctx.fillStyle = rgba(ramp(FM.rate[k] / FM.rateMax), 0.92 * u);
				ctx.beginPath();
				ctx.arc(fx(FM.xy[k][0]), fy(FM.xy[k][1]), 2 + 10 * Math.sqrt(FM.size[k] / FMAX), 0, Math.PI * 2);
				ctx.fill();
			}
		}
	};
	// the colour of firm i while the stage turns from plain dots to the score
	function mixCol(i: number, al: number) {
		const s = TW.srank[i];
		const c = SCORE_LO.map((v, k) => v + (SCORE_HI[k] - v) * Math.pow(s, 1.4));
		const p = [249, 233, 196];
		const m = c.map((v, k) => Math.round(lerp(p[k], v, back)));
		return `rgba(${m[0]}, ${m[1]}, ${m[2]}, ${lerp(0.3, 0.62, back) * al})`;
	}

	// --- the eyebrow of each phase
	const phases: [number, number, string][] = [
		[T.first, T.graph, 'At first · failure looks local'],
		[T.graph, T.fraudToo, 'Study 3 · the map of failure'],
		[T.fraudToo, T.zone, 'Two maps · failure and fraud'],
		[T.zone, T.smooth, 'Study 3 · the danger zone'],
		[T.smooth, T.disappears, 'The fair null · a linear score']
	];

	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			{phases.map(([p0, p1, label]) => {
				const on = prog(t, p0 - 0.6, p0) * (1 - prog(t, p1 - 0.6, p1 - 0.1));
				return on > 0 ? (
					<div key={label} style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', opacity: on }}>
						<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
							{label}
						</Eyebrow>
					</div>
				) : null;
			})}
			<CanvasLayer draw={draw} />
			{/* the stage's caption and legends */}
			<div style={{ position: 'absolute', left: 150, top: 196, fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: pointsOn * (1 - zoom) * (1 - fraudOn) }}>
				{TW.n.toLocaleString('en-US')} Taiwanese firms · <span style={{ color: C.rose }}>failed</span> · {ballsOn > 0.5 ? 'balls of radius ε = 0.15' : 'first two principal axes of the five ranks'}
			</div>
			<div style={{ position: 'absolute', left: 150, top: 196, fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: fraudOn }}>
				Failure · {TW.n.toLocaleString('en-US')} Taiwanese firms, ε = 0.15
			</div>
			<div style={{ position: 'absolute', left: FX, top: 196, fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: fraudOn }}>
				Fraud · {D.fraudStats.mapN.toLocaleString('en-US')} US firm-years, 1991–2014, ε = 0.55
			</div>
			<Legend t={t} on={ballsOn} />
			<Moran t={t} />
			<FraudStats t={t} on={fraudOn} />
			<Neighbours t={t} zoom={zoom} />
			<Zone t={t} emptyOn={emptyOn} thirdOn={thirdOn} />
			<Smooth t={t} />
			<FairNull t={t} s1={s1} s2={s2} />
		</AbsoluteFill>
	);
};

const RX = 1080,
	RW = 700;
const panel = (t: number, a: number, b: number): React.CSSProperties => {
	const on = prog(t, a - 0.3, a + 0.6, easeOut) * (1 - prog(t, b - 0.6, b - 0.1));
	return { position: 'absolute', left: RX, width: RW, opacity: on, transform: `translateY(${(1 - Math.min(1, on * 1.2)) * 14}px)`, display: on > 0 ? 'block' : 'none' };
};

const Legend: React.FC<{ t: number; on: number }> = ({ on }) => (
	<div style={{ position: 'absolute', left: 150, top: 946, display: 'flex', alignItems: 'center', gap: 12, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: on }}>
		<span>failed share of the ball</span>
		<span style={{ fontVariantNumeric: 'tabular-nums' }}>0</span>
		<span style={{ width: 150, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${C.ramp.join(', ')})` }} />
		<span>30%+</span>
	</div>
);

/** "On the Ball Mapper graph, failure clusters far more than shuffled labels allow." */
const Moran: React.FC<{ t: number }> = ({ t }) => {
	const I = TW.moran15.I,
		q = TW.moran15.q95;
	const W = 560;
	const bar = prog(t, T.graph + 0.6, T.graph + 1.6, easeOut);
	const nb = prog(t, T.shuffled - 0.2, T.shuffled + 0.7, easeOut);
	return (
		<>
			<div style={{ ...panel(t, T.graph, T.fraudToo), top: 300 }}>
				<div style={{ ...panelStyle, padding: '34px 40px' }}>
					<Eyebrow size={15}>Spatial autocorrelation</Eyebrow>
					<div style={{ fontFamily: F.body, fontSize: 22, color: C.inkDim, marginTop: 14, lineHeight: 1.45 }}>Moran’s I of the failed share, across the map’s edges</div>
					<div style={{ marginTop: 30, display: 'grid', gap: 22 }}>
						<div>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
								<span style={{ fontFamily: F.ui, fontSize: 17, color: C.ink }}>The map</span>
								<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.rose }}>{(I * bar).toFixed(2)}</span>
							</div>
							<div style={{ height: 8, borderRadius: 4, background: C.bg3, marginTop: 6 }}>
								<div style={{ width: (W * I * bar) / 0.6, height: 8, borderRadius: 4, background: C.rose, opacity: 0.85 }} />
							</div>
						</div>
						<div style={{ opacity: nb }}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
								<span style={{ fontFamily: F.ui, fontSize: 17, color: C.inkDim }}>Labels shuffled, 95th percentile</span>
								<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 48, color: C.inkDim }}>{q.toFixed(2)}</span>
							</div>
							<div style={{ height: 8, borderRadius: 4, background: C.bg3, marginTop: 6 }}>
								<div style={{ width: (W * q * nb) / 0.6, height: 8, borderRadius: 4, background: C.inkFaint }} />
							</div>
						</div>
					</div>
					<Cite size={14} style={{ marginTop: 26 }}>
						{REF.moran1950} · {REF.dlotko2019}
					</Cite>
				</div>
			</div>
			{/* the same numbers, compact, under the stage while the fraud atlas is shown */}
			<div style={{ position: 'absolute', left: 560, top: 946, fontFamily: F.ui, fontSize: 15, color: C.inkDim, opacity: prog(t, T.fraudToo - 0.2, T.fraudToo + 0.6) * (1 - prog(t, T.zone - 0.8, T.zone - 0.2)) }}>
				Moran’s I <span style={{ color: C.rose }}>{I.toFixed(2)}</span> · shuffled ≤ {q.toFixed(2)}
			</div>
		</>
	);
};

/** "Fraud, too, concentrates in one connected region, where accruals, soft assets and size are all high." */
const FraudStats: React.FC<{ t: number; on: number }> = ({ t, on }) => {
	const fs = D.fraudStats;
	const pr = FM.profile;
	const rows = [
		['Accruals', pr.dims.indexOf('ch_rsst')],
		['Soft assets', pr.dims.indexOf('soft_assets')],
		['Size', pr.dims.indexOf('log_at')]
	] as const;
	const pOn = prog(t, T.accruals - 0.3, T.accruals + 0.6, easeOut);
	const BW = 300;
	return (
		<div style={{ position: 'absolute', left: FX, top: 836, width: 660, opacity: on }}>
			<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim }}>
				Moran’s I <span style={{ color: C.rose }}>{fs.morans_I.toFixed(2)}</span> · shuffled ≤ {fs.morans_I_null_q95.toFixed(2)} ·{' '}
				<span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
					AAER rate 0 <span style={{ width: 90, height: 7, borderRadius: 4, background: `linear-gradient(90deg, ${C.ramp.join(', ')})` }} /> {(100 * FM.rateMax).toFixed(1)}%
				</span>
			</div>
			<div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 14, rowGap: 5, marginTop: 14, opacity: pOn, alignItems: 'center' }}>
				{rows.map(([lab, k]) => (
					<React.Fragment key={lab}>
						<span style={{ fontFamily: F.ui, fontSize: 14, color: C.ink, width: 90 }}>{lab}</span>
						<span style={{ position: 'relative', width: BW, height: 8, borderRadius: 4, background: C.bg3, display: 'inline-block' }}>
							<span style={{ position: 'absolute', left: 0, top: 0, width: BW * pr.top[k] * pOn, height: 8, borderRadius: 4, background: C.rose, opacity: 0.85 }} />
							<span style={{ position: 'absolute', left: BW * pr.lower[k] - 1, top: -3, width: 2, height: 14, background: C.inkDim }} />
							<span style={{ position: 'absolute', left: BW + 14, top: -5, fontFamily: F.ui, fontSize: 14, color: C.rose, whiteSpace: 'nowrap' }}>{Math.round(100 * pr.top[k])}th pct</span>
						</span>
					</React.Fragment>
				))}
			</div>
			<div style={{ fontFamily: F.ui, fontSize: 13, color: C.inkFaint, marginTop: 8, opacity: pOn }}>bars: the highest-rate tenth of balls · ticks: the lower half</div>
		</div>
	);
};

/** "Of the ten nearest neighbours of a failed firm, twenty-two per cent have also failed, against a base rate of three per cent." */
const Neighbours: React.FC<{ t: number; zoom: number }> = ({ t }) => {
	const k = TW.kshare;
	const big = prog(t, T.twentyTwo - 0.3, T.twentyTwo + 0.9, easeOut);
	const base = prog(t, T.base - 0.3, T.base + 0.6, easeOut);
	const W = 560;
	const S = 0.25; // the bars' full scale
	const row = (label: string, v: number, col: string, on: number, note?: string) => (
		<div style={{ opacity: on }}>
			<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
				<span style={{ fontFamily: F.ui, fontSize: 17, color: C.ink }}>{label}</span>
				<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: col }}>{pct(v * Math.min(1, on * 1.1))}</span>
			</div>
			<div style={{ height: 8, borderRadius: 4, background: C.bg3, marginTop: 6 }}>
				<div style={{ width: (W * v * on) / S, height: 8, borderRadius: 4, background: col, opacity: 0.85 }} />
			</div>
			{note && <div style={{ fontFamily: F.ui, fontSize: 14, color: C.inkFaint, marginTop: 6 }}>{note}</div>}
		</div>
	);
	return (
		<div style={{ ...panel(t, T.ten + 0.4, T.graph - 0.2), top: 290 }}>
			<div style={{ ...panelStyle, padding: '34px 40px' }}>
				<Eyebrow size={15}>A failed firm’s ten nearest neighbours</Eyebrow>
				<div style={{ fontFamily: F.body, fontSize: 21, color: C.inkDim, marginTop: 14, lineHeight: 1.45 }}>nearest in all five ranks, drawn on two axes</div>
				<div style={{ marginTop: 28, display: 'grid', gap: 22 }}>
					{row('Also failed, on average', k.obs_share_bankrupt_neighbours, C.rose, big)}
					{row('Base rate', TW.base, C.inkDim, base)}
					{row('Labels shuffled, 95th percentile', k.null_q95, C.inkFaint, base)}
				</div>
			</div>
		</div>
	);
};

/** "Even the danger zone, the top tenth of a linear score, is not uniform. It holds three quarters of all failures, yet ..." */
const Zone: React.FC<{ t: number; emptyOn: number; thirdOn: number }> = ({ t, emptyOn, thirdOn }) => {
	const z = TW.zoneStats;
	const stats = prog(t, T.quarters - 0.4, T.quarters + 0.5, easeOut);
	const strip = prog(t, T.none - 0.6, T.none + 0.4, easeOut);
	const SW = 560,
		DOT = 9;
	const x = (bin: number) => 20 + (bin * 0.025 * SW) / 0.62;
	return (
		<div style={{ ...panel(t, T.zone, T.smooth), top: 250 }}>
			<div style={{ ...panelStyle, padding: '30px 40px 28px' }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright, lineHeight: 1.1 }}>The top tenth of a linear score</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 19, color: C.inkDim, marginTop: 8 }}>a logistic regression on the five ranks, like the Z-score’s distress zone</div>
				<div style={{ display: 'flex', gap: 46, marginTop: 24, opacity: stats }}>
					{[
						[pct(z.share_firms, 0), 'of firms'],
						[pct(z.share_of_bankrupt_in_zone, 0), 'of failures'],
						[pct(z.bankrupt_rate_in_zone, 0), 'of its firms fail']
					].map(([v, l]) => (
						<div key={l}>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 46, color: C.goldBright, lineHeight: 1 }}>{v}</div>
							<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 6 }}>{l}</div>
						</div>
					))}
				</div>
				<div style={{ marginTop: 26, opacity: strip }}>
					<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim }}>
						Its {z.n_zone_balls} balls, by failure rate <span style={{ color: C.inkFaint }}>(dot area: firms in the ball)</span>
					</div>
					<svg width={SW + 40} height={196} style={{ overflow: 'visible', marginTop: 6 }}>
						{STRIP.map(({ k, bin, level }, i) => {
							const r = ZB.rate[k];
							const hl = r === 0 ? emptyOn : r >= 1 / 3 - 1e-9 ? thirdOn : 0;
							const col = r === 0 && emptyOn > 0 ? C.teal : r >= 1 / 3 - 1e-9 && thirdOn > 0 ? C.rose : ramp(r / 0.3);
							const on = clamp(strip * 2 - (i / STRIP.length) * 1);
							return (
								<circle
									key={k}
									cx={x(bin)}
									cy={160 - level * DOT}
									r={(1.6 + Math.sqrt(ZB.size[k]) * 0.62) * on}
									fill={col}
									opacity={0.55 + 0.45 * Math.max(hl, emptyOn === 0 && thirdOn === 0 ? 1 : 0)}
								/>
							);
						})}
						<line x1={10} x2={SW + 30} y1={174} y2={174} stroke={C.line} />
						{[0, 0.2, 0.4, 0.6].map((v) => (
							<text key={v} x={x(v / 0.025)} y={194} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="middle">
								{Math.round(100 * v)}%
							</text>
						))}
						<text x={x(0) + 12} y={14} fill={C.teal} fontFamily={F.ui} fontSize={15} opacity={emptyOn}>
							{ZB.empty} with no failure
						</text>
						<text x={x(1 / 3 / 0.025)} y={84} fill={C.rose} fontFamily={F.ui} fontSize={15} opacity={thirdOn}>
							{THIRD} where a third or more fail
						</text>
					</svg>
				</div>
				<Cite size={14} style={{ marginTop: 6, ...enter(t, T.found - 0.2, 0.7, 6, 3) }}>
					as {REF.qiu2020} found in their maps
				</Cite>
			</div>
		</div>
	);
};

/** "But a linear score is smooth. Nearby firms have similar scores, so similar risk, and clustering follows without any topology." */
const Smooth: React.FC<{ t: number }> = ({ t }) => (
	<div style={{ ...panel(t, T.smooth, T.fairNull), top: 330 }}>
		<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 56, color: C.inkBright, lineHeight: 1.1 }}>A linear score is smooth.</div>
		<div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 30, fontFamily: F.ui, fontSize: 16, color: C.inkDim }}>
			<span>low</span>
			<span style={{ width: 260, height: 9, borderRadius: 5, background: `linear-gradient(90deg, ${scoreCol(0, 1)}, ${scoreCol(0.5, 1)}, ${scoreCol(1, 1)})` }} />
			<span>high</span>
			<span style={{ color: C.inkFaint }}>· the firm’s logistic score</span>
		</div>
		<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 27, lineHeight: 1.5, color: C.inkDim, marginTop: 40, width: 640, ...enter(t, T.nearby - 0.2, 0.8, 10, 4) }}>
			Nearby firms have similar scores, so similar risk.{' '}
			<span style={{ ...enter(t, T.clustering - 0.3, 0.8, 0, 3) }}>Clustering follows, with no topology at all.</span>
		</div>
	</div>
);

/** "The fair null therefore shuffles labels only among firms with nearly the same score." */
const FairNull: React.FC<{ t: number; s1: number; s2: number }> = ({ t, s1, s2 }) => {
	const W = 600,
		H = 120;
	const hist = prog(t, T.fairNull + 0.6, T.fairNull + 1.8, easeOut);
	return (
		<div style={{ ...panel(t, T.fairNull, T.disappears - 0.2), top: 290 }}>
			<div style={{ ...panelStyle, padding: '34px 40px' }}>
				<Eyebrow size={15}>The linear-score null</Eyebrow>
				<div style={{ fontFamily: F.body, fontSize: 25, color: C.ink, marginTop: 16, lineHeight: 1.45, width: 600 }}>
					Shuffle the failure labels only among firms with nearly the same score: within each of 100 bins of equal size.
				</div>
				<svg width={W} height={H + 40} style={{ marginTop: 26, overflow: 'visible', opacity: hist }}>
					{BINS.map((c, i) => (
						<rect key={i} x={(i * W) / 100 + 0.6} width={W / 100 - 1.2} y={H - (H * c * hist) / BMAX} height={(H * c * hist) / BMAX} fill={C.rose} opacity={0.8} />
					))}
					<line x1={0} x2={W} y1={H + 0.5} y2={H + 0.5} stroke={C.line} />
					<text x={0} y={H + 22} fill={C.inkFaint} fontFamily={F.ui} fontSize={13}>
						low score
					</text>
					<text x={W} y={H + 22} fill={C.inkFaint} fontFamily={F.ui} fontSize={13} textAnchor="end">
						high score
					</text>
				</svg>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 6, opacity: hist }}>failures in each bin: every shuffle keeps them</div>
				<div style={{ display: 'flex', gap: 12, marginTop: 22 }}>
					{[s1, s2].map((s, i) => (
						<span
							key={i}
							style={{
								fontFamily: F.ui,
								fontSize: 14,
								letterSpacing: '0.12em',
								textTransform: 'uppercase',
								padding: '6px 14px',
								borderRadius: 999,
								border: `1px solid ${s > 0 ? C.rose : C.lineFaint}`,
								color: s > 0 ? C.rose : C.inkFaint,
								background: s > 0 && s < 1 ? C.roseSoft : 'transparent'
							}}
						>
							Shuffle {i + 1}
						</span>
					))}
				</div>
			</div>
		</div>
	);
};
