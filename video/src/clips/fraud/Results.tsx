/**
 * "Against it, every finding disappears. The share of failed neighbours, twenty-two per cent, is
 * just what the score predicts. On both maps, the clustering is no stronger than the score alone
 * implies, and neither is the spread inside the danger zone."
 *
 * The four findings against both nulls (results/bankruptcy.json, results/linear_null.json): each
 * band runs from zero to the null's 95th percentile, its tick at the null's mean. The data's dot lies
 * far beyond the shuffled labels and inside the linear-score null.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter, clamp } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, pct } from './data';

const X0 = 820,
	XW = 640,
	TOP = 300,
	ROW = 140;

export const Results: React.FC<{ t: number }> = ({ t }) => {
	const a = T.disappears - 0.5;
	const out = prog(t, T.inside - 0.7, T.inside - 0.1, ease);
	if (t < a || out >= 1) return null;
	const hl = [prog(t, T.share - 0.2, T.share + 0.5) * (1 - prog(t, T.both - 0.4, T.both)), ...[1, 2].map(() => prog(t, T.both - 0.2, T.both + 0.5) * (1 - prog(t, T.spread - 0.4, T.spread))), prog(t, T.spread - 0.2, T.spread + 0.5)];
	const fmt = (v: number, f: 'pct' | 'num') => (f === 'pct' ? pct(v) : v.toFixed(2));
	const pf = (p: number) => (p < 0.01 ? '< 0.01' : p.toFixed(2));
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Against the fair null · every finding disappears
				</Eyebrow>
			</div>
			{/* column heads */}
			<div style={{ position: 'absolute', left: 1520, top: TOP - 58, width: 280, display: 'flex', justifyContent: 'space-between', fontFamily: F.ui, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.inkFaint, opacity: prog(t, a, a + 0.8) }}>
				<span style={{ width: 130, textAlign: 'center', whiteSpace: 'nowrap' }}>p · shuffled</span>
				<span style={{ width: 130, textAlign: 'center', whiteSpace: 'nowrap', color: C.gold, opacity: prog(t, T.disappears + 0.8, T.disappears + 1.6) }}>p · score bins</span>
			</div>
			{D.tests.map((r, i) => {
				const on = prog(t, a + 0.2 * i, a + 0.8 + 0.2 * i, easeOut);
				const sOn = prog(t, T.disappears + 0.9 + 0.3 * i, T.disappears + 2.0 + 0.3 * i, easeOut);
				const max = 1.2 * Math.max(r.obs, r.scoreNull.q95);
				const x = (v: number) => X0 + (XW * v) / max;
				const y = TOP + i * ROW;
				const inside = sOn > 0.9;
				return (
					<div key={r.label} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, opacity: on }}>
						<div style={{ position: 'absolute', left: 150, top: y - 34, width: 1640, height: ROW - 20, ...panelStyle, borderRadius: 14, opacity: 0.35 + 0.65 * hl[i], border: `1px solid ${hl[i] > 0.5 ? C.line : C.lineFaint}` }} />
						<div style={{ position: 'absolute', left: 190, top: y - 14, width: 580 }}>
							<div style={{ fontFamily: F.ui, fontSize: 13, letterSpacing: '0.16em', textTransform: 'uppercase', color: r.map === 'Fraud' ? C.violet : C.teal }}>{r.map === 'Fraud' ? 'Study 2 · fraud' : 'Study 3 · failure'}</div>
							<div style={{ fontFamily: F.ui, fontSize: 20, color: C.ink, marginTop: 6, lineHeight: 1.3 }}>{r.label}</div>
							{r.note && <div style={{ fontFamily: F.ui, fontSize: 13, color: C.inkFaint, marginTop: 4 }}>{r.note}</div>}
						</div>
						<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
							<line x1={X0} x2={X0 + XW} y1={y + 30} y2={y + 30} stroke={C.line} />
							{/* labels shuffled */}
							<rect x={X0} y={y - 6} width={x(r.labelNull.q95) - X0} height={12} rx={3} fill={C.inkFaint} opacity={0.35} />
							<line x1={x(r.labelNull.mean)} x2={x(r.labelNull.mean)} y1={y - 10} y2={y + 10} stroke={C.inkDim} strokeWidth={2} />
							<text x={x(r.labelNull.mean)} y={y + 52} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
								{fmt(r.labelNull.mean, r.fmt)}
							</text>
							{/* the linear-score null */}
							<rect x={X0} y={y + 10} width={(x(r.scoreNull.q95) - X0) * sOn} height={12} rx={3} fill={C.gold} opacity={0.4} />
							<line x1={x(r.scoreNull.mean)} x2={x(r.scoreNull.mean)} y1={y + 6} y2={y + 26} stroke={C.goldBright} strokeWidth={2} opacity={sOn} />
							<text x={x(r.scoreNull.mean)} y={y + 52} fill={C.gold} fontFamily={F.ui} fontSize={14} textAnchor="middle" opacity={sOn}>
								{fmt(r.scoreNull.mean, r.fmt)}
							</text>
							{/* the data */}
							<circle cx={x(r.obs)} cy={y + 8} r={9} fill={inside ? C.inkBright : C.rose} stroke={C.bg1} strokeWidth={2} />
							<text x={x(r.obs)} y={y - 20} fill={inside ? C.inkBright : C.rose} fontFamily={F.elegant} fontWeight={600} fontSize={30} textAnchor="middle" stroke={C.bg1} strokeWidth={6} paintOrder="stroke">
								{fmt(r.obs, r.fmt)}
							</text>
						</svg>
						<div style={{ position: 'absolute', left: 1520, top: y - 10, width: 280, display: 'flex', justifyContent: 'space-between', fontFamily: F.elegant, fontWeight: 600, fontSize: 32 }}>
							<span style={{ width: 130, textAlign: 'center', color: C.rose }}>{pf(r.labelNull.p)}</span>
							<span style={{ width: 130, textAlign: 'center', color: C.goldBright, opacity: clamp(sOn * 1.4 - 0.4) }}>{pf(r.scoreNull.p)}</span>
						</div>
					</div>
				);
			})}
			{/* legend under the rows */}
			<div style={{ position: 'absolute', left: 190, top: TOP + 4 * ROW - 6, display: 'flex', gap: 34, alignItems: 'center', fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: prog(t, T.disappears + 1, T.disappears + 2) }}>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
					<span style={{ width: 12, height: 12, borderRadius: 6, background: C.rose }} />
					the data
				</span>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
					<span style={{ width: 34, height: 10, borderRadius: 3, background: C.inkFaint, opacity: 0.6 }} />
					labels shuffled
				</span>
				<span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
					<span style={{ width: 34, height: 10, borderRadius: 3, background: C.gold, opacity: 0.6 }} />
					labels shuffled within score bins
				</span>
				<span style={{ color: C.inkFaint }}>bands end at the null’s 95th percentile; ticks and small numbers are its mean</span>
			</div>
		</AbsoluteFill>
	);
};
