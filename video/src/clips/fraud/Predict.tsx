/**
 * "Local topology does not improve prediction either. The persistence of a firm's neighbourhood
 * carries some signal on its own, but the accounting data already hold it. Adding topology moves
 * the AUC by less than a hundredth for fraud, and by less than two thousandths for failure."
 *
 * Topology alone against the raw items (results/fraud.json), then the change in AUC from adding the
 * topology block: out of time for fraud (paired bootstrap intervals), cross-validated for failure
 * (mean over 50 folds, against the fold-to-fold spread).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D, signed } from './data';

const PR = D.predict;
const AX = 0.02; // the axis runs from -AX to +AX
const X0 = 1010,
	XW = 600;
const x = (v: number) => X0 + ((v + AX) / (2 * AX)) * XW;

export const Predict: React.FC<{ t: number }> = ({ t }) => {
	const a = T.predict - 0.5;
	const out = prog(t, T.so - 0.7, T.so - 0.1, ease);
	if (t < a || out >= 1) return null;
	const alone = prog(t, T.persistence - 0.3, T.persistence + 0.8, easeOut);
	const held = prog(t, T.accounting - 0.3, T.accounting + 0.6, easeOut);
	const forest = prog(t, T.adding - 0.4, T.adding + 0.8, easeOut);
	const hf = prog(t, T.hundredth - 0.3, T.hundredth + 0.5);
	const hb = prog(t, T.thousandths - 0.3, T.thousandths + 0.5);
	const ticks = [-0.02, -0.01, 0, 0.01, 0.02];
	const RY = 48;
	const fTop = 450,
		bTop = fTop + 3 * RY + 120;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Prediction · the local topology of each firm
				</Eyebrow>
			</div>
			{/* topology alone, and the raw items */}
			<div style={{ position: 'absolute', left: 130, top: 240, width: 520, ...panelStyle, padding: '32px 38px', boxSizing: 'border-box', opacity: alone }}>
				<div style={{ fontFamily: F.ui, fontSize: 15, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>Fraud, out of time, AUC</div>
				<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkFaint, marginTop: 6 }}>2003–2008 · {PR.testFrauds} misstatements</div>
				{[
					['Topology of the neighbourhood, alone', `${PR.tdaAlone[0].toFixed(2)}–${PR.tdaAlone[1].toFixed(2)}`, C.blue, alone, Math.max(...PR.tdaAlone)],
					['Raw accounting items', PR.raw.toFixed(2), C.ink, held, PR.raw]
				].map(([l, v, col, on, val]) => (
					<div key={l as string} style={{ marginTop: 26, opacity: on as number }}>
						<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
							<span style={{ fontFamily: F.ui, fontSize: 18, color: C.ink, marginRight: 16 }}>{l as string}</span>
							<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: col as string, whiteSpace: 'nowrap' }}>{v as string}</span>
						</div>
						{/* AUC from 0.5 (chance) to 0.8 */}
						<div style={{ height: 8, borderRadius: 4, background: C.bg3, marginTop: 6 }}>
							<div style={{ width: `${(100 * ((val as number) - 0.5) * (on as number)) / 0.3}%`, height: 8, borderRadius: 4, background: col as string, opacity: 0.85 }} />
						</div>
					</div>
				))}
				<div style={{ fontFamily: F.ui, fontSize: 14, color: C.inkFaint, marginTop: 14, opacity: held }}>bars from 0.5, chance</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 23, color: C.inkDim, marginTop: 24, lineHeight: 1.45, ...enter(t, T.accounting - 0.1, 0.8, 8, 3) }}>Some signal on its own, but the accounting data already hold it.</div>
			</div>
			{/* the change in AUC from adding topology */}
			<div style={{ position: 'absolute', left: X0, top: 250, width: XW, opacity: forest }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>Adding topology: change in AUC</div>
				<div style={{ display: 'flex', gap: 26, marginTop: 14, fontFamily: F.ui, fontSize: 15, color: C.inkDim }}>
					<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span style={{ width: 12, height: 12, borderRadius: 6, background: C.gold }} />
						RUSBoost
					</span>
					<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span style={{ width: 12, height: 12, borderRadius: 6, background: C.teal }} />
						gradient boosting
					</span>
					<span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
						<span style={{ width: 12, height: 12, borderRadius: 6, background: C.violet }} />
						logistic regression
					</span>
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible', opacity: forest }}>
				{[
					[fTop - 54, `Fraud · out of time · 95% intervals`, hf, 3],
					[bTop - 54, `Failure · cross-validated · shaded: fold-to-fold sd`, hb, 4]
				].map(([yy, lab, h, rows]) => (
					<g key={lab as string}>
						<rect x={X0 - 320} y={(yy as number) - 26} width={XW + 350} height={(rows as number) * RY + 74} rx={14} fill={C.bg2} opacity={0.35 + 0.4 * (h as number)} stroke={(h as number) > 0.5 ? C.line : C.lineFaint} />
						<text x={X0 - 300} y={(yy as number) + 2} fill={C.gold} fontFamily={F.ui} fontSize={15} letterSpacing="0.12em">
							{(lab as string).toUpperCase()}
						</text>
						<text x={X0 + XW} y={(yy as number) + 4} fill={C.goldBright} fontFamily={F.elegant} fontWeight={600} fontSize={26} textAnchor="end" opacity={h as number}>
							{rows === 3 ? 'all within ±0.01' : 'all within ±0.002'}
						</text>
						{ticks.map((v) => (
							<line key={v} x1={x(v)} x2={x(v)} y1={(yy as number) + 22} y2={(yy as number) + 26 + (rows as number) * RY} stroke={v === 0 ? C.lineStrong : C.lineFaint} />
						))}
					</g>
				))}
				{/* the fold-to-fold spread, for failure */}
				<rect x={x(-PR.foldSd)} y={bTop - 28} width={x(PR.foldSd) - x(-PR.foldSd)} height={4 * RY} fill={C.gold} opacity={0.07} />
				{ticks.map((v) => (
					<text key={v} x={x(v)} y={bTop + 4 * RY + 16} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} textAnchor="middle">
						{v === 0 ? '0' : signed(v, 2)}
					</text>
				))}
				{PR.fraud.map((r, i) => {
					const yy = fTop + i * RY;
					return (
						<g key={r.label}>
							<text x={X0 - 300} y={yy + 6} fill={C.ink} fontFamily={F.ui} fontSize={17}>
								on {r.label}
							</text>
							{[
								[r.rus, C.gold, -8],
								[r.hgb, C.teal, 8]
							].map(([d, col, dy]) => {
								const dd = d as { mean: number; lo: number; hi: number };
								return (
									<g key={col as string}>
										<line x1={x(dd.lo)} x2={x(dd.hi)} y1={yy + (dy as number)} y2={yy + (dy as number)} stroke={col as string} strokeWidth={2} opacity={0.75} />
										<circle cx={x(dd.mean)} cy={yy + (dy as number)} r={6} fill={col as string} />
									</g>
								);
							})}
						</g>
					);
				})}
				{PR.failure.map((r, i) => {
					const yy = bTop + i * RY;
					const col = r.label.includes('logistic') ? C.violet : C.teal;
					return (
						<g key={r.label}>
							<text x={X0 - 300} y={yy + 6} fill={C.ink} fontFamily={F.ui} fontSize={17}>
								on {r.label}
							</text>
							<circle cx={x(r.d)} cy={yy} r={6} fill={col} />
							<text x={x(r.d) + 14} y={yy + 5} fill={C.inkDim} fontFamily={F.ui} fontSize={14}>
								{signed(r.d, 4)}
							</text>
						</g>
					);
				})}
			</svg>
		</AbsoluteFill>
	);
};
