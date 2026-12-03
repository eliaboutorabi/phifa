/**
 * "For fraud, we use the benchmark of Bao and colleagues: a hundred and forty-six thousand US
 * firm-years, with misstatements named in the SEC's enforcement releases. For failure, nearly seven
 * thousand Taiwanese firms, two hundred and twenty of which failed, placed by five ratios close to
 * Altman's Z-score, as an earlier Ball Mapper study placed American firms."
 *
 * The two datasets as cards, each with a field of dots: one dot per hundred firm-years for fraud,
 * one per firm for failure, the outcomes in rose. Both counts come from the data.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter, rng } from '../../lib/anim';
import { Eyebrow, IconChip, Cite, panelStyle } from '../../components/ui';
import { CanvasLayer, rgba } from '../../components/CanvasLayer';
import { FraudIcon, FailureIcon } from '../../icons';
import { REF } from '../../refs';
import { T } from './timeline';
import { D } from './data';

const FS = D.fraudStats;
const fmt = (v: number) => v.toLocaleString('en-US');
// the fields: one dot per 100 firm-years (fraud) and one per firm (failure), outcomes scattered at random
function field(n: number, k: number, seed: number) {
	const r = rng(seed);
	const idx = Array.from({ length: n }, (_, i) => i);
	for (let i = n - 1; i > 0; i--) {
		const j = Math.floor(r() * (i + 1));
		[idx[i], idx[j]] = [idx[j], idx[i]];
	}
	const hit = new Set(idx.slice(0, k));
	return Array.from({ length: n }, (_, i) => hit.has(i));
}
const NF = Math.round(FS.n / 100),
	KF = Math.round(FS.misstated / 100);
const FRAUD = field(NF, KF, 5);
const FAIL = field(D.tw.n, D.tw.failed, 9);

const CARD_W = 760,
	CARD_H = 690,
	TOP = 210,
	LX = 170,
	RX = 1920 - 170 - CARD_W;
const FIELD_TOP = TOP + 262,
	FIELD_W = 640,
	FIELD_H = 180;

export const Datasets: React.FC<{ t: number }> = ({ t }) => {
	const a = T.fraud - 0.5;
	const out = prog(t, T.first - 0.8, T.first - 0.1, ease);
	if (t < a || out >= 1) return null;
	const left = prog(t, a, a + 0.9, easeOut);
	const right = prog(t, T.failure - 0.4, T.failure + 0.5, easeOut);
	const fIn = prog(t, T.firmYears - 0.6, T.firmYears + 1.6);
	const fHit = prog(t, T.sec - 0.2, T.sec + 0.8);
	const tIn = prog(t, T.taiwanese - 0.4, T.taiwanese + 1.6);
	const tHit = prog(t, T.failed - 0.2, T.failed + 0.8);
	// the seven signals of the fraud map (results/fraud_bm_profile.json), and the five ratios of the failure map
	const signals = ['Accruals', 'Δ receivables', 'Δ inventory', 'Soft assets', 'Δ cash sales', 'Δ return on assets', 'Size'];
	const ratios = ['Working capital / total assets', 'Retained earnings / total assets', 'Return on assets, before interest', 'Equity / liabilities', 'Asset turnover'];

	const drawField = (ctx: CanvasRenderingContext2D, x0: number, cols: number, hits: boolean[], r: number, on: number, hit: number, alpha: number) => {
		const rows = Math.ceil(hits.length / cols);
		const dx = FIELD_W / cols,
			dy = FIELD_H / Math.max(rows, 1);
		hits.forEach((h, i) => {
			const c = i % cols,
				rr = Math.floor(i / cols);
			// the field fills from left to right
			const u = Math.min(1, Math.max(0, on * 1.3 - (c / cols) * 0.3));
			if (u <= 0) return;
			const isHit = h && hit > 0;
			ctx.fillStyle = isHit ? rgba(C.rose, (0.25 + 0.75 * hit) * u * alpha) : rgba(C.cloudPoint, 0.33 * u * alpha);
			ctx.beginPath();
			ctx.arc(x0 + (c + 0.5) * dx, FIELD_TOP + (rr + 0.5) * dy, isHit ? r * (1 + 0.6 * hit) : r, 0, Math.PI * 2);
			ctx.fill();
		});
	};

	const card = (x: number, on: number): React.CSSProperties => ({
		position: 'absolute',
		left: x,
		top: TOP,
		width: CARD_W,
		height: CARD_H,
		boxSizing: 'border-box',
		padding: '34px 40px',
		...panelStyle,
		opacity: on,
		transform: `translateY(${(1 - on) * 18}px)`
	});

	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Studies 2 and 3 · two maps of firms
				</Eyebrow>
			</div>
			<div style={card(LX, left)}>
				<Eyebrow size={15}>
					<IconChip icon={FraudIcon} size={34} />
					Study 2 · fraud
				</Eyebrow>
				<div style={{ display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 26 }}>
					<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 92, lineHeight: 1, color: C.inkBright }}>{fmt(FS.n)}</span>
					<span style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 26, color: C.inkDim }}>
						US firm-years, {FS.years[0]}–{FS.years[1]}
					</span>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 18, color: C.inkDim, marginTop: 16, lineHeight: 1.5, ...enter(t, T.sec - 0.3, 0.7, 8, 3) }}>
					<span style={{ color: C.rose }}>{fmt(FS.misstated)}</span> misstated, as named in SEC enforcement releases
				</div>
				<div style={{ position: 'absolute', left: 40, top: FIELD_TOP - TOP - 26, fontFamily: F.ui, fontSize: 14, color: C.inkFaint, opacity: fIn }}>one dot per hundred firm-years</div>
				<div style={{ position: 'absolute', left: 40, top: FIELD_TOP - TOP + FIELD_H + 18, display: 'flex', flexWrap: 'wrap', gap: '8px 10px', width: CARD_W - 80 }}>
					{signals.map((r, i) => (
						<span
							key={r}
							style={{
								fontFamily: F.ui,
								fontSize: 15,
								color: C.ink,
								padding: '5px 12px',
								borderRadius: 999,
								border: `1px solid ${C.line}`,
								background: C.goldSoft,
								...enter(t, T.sec + 1.4 + 0.12 * i, 0.6, 6, 3)
							}}
						>
							{r}
						</span>
					))}
				</div>
				<Cite size={15} style={{ position: 'absolute', left: 40, bottom: 30, ...enter(t, T.bao - 0.2, 0.7, 6, 3) }}>
					{REF.bao2020}
				</Cite>
			</div>
			<div style={card(RX, right)}>
				<Eyebrow size={15}>
					<IconChip icon={FailureIcon} size={34} />
					Study 3 · failure
				</Eyebrow>
				<div style={{ display: 'flex', alignItems: 'baseline', gap: 18, marginTop: 26 }}>
					<span style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 92, lineHeight: 1, color: C.inkBright }}>{fmt(D.tw.n)}</span>
					<span style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 26, color: C.inkDim }}>Taiwanese firms</span>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 18, color: C.inkDim, marginTop: 16, lineHeight: 1.5, ...enter(t, T.failed - 0.3, 0.7, 8, 3) }}>
					<span style={{ color: C.rose }}>{fmt(D.tw.failed)}</span> failed ({(100 * D.tw.base).toFixed(1)}%)
				</div>
				<div style={{ position: 'absolute', left: 40, top: FIELD_TOP - TOP - 26, fontFamily: F.ui, fontSize: 14, color: C.inkFaint, opacity: tIn }}>one dot per firm</div>
				{/* the five ratios replace the field's caption */}
				<div style={{ position: 'absolute', left: 40, top: FIELD_TOP - TOP + FIELD_H + 18, display: 'flex', flexWrap: 'wrap', gap: '8px 10px', width: CARD_W - 80 }}>
					{ratios.map((r, i) => (
						<span
							key={r}
							style={{
								fontFamily: F.ui,
								fontSize: 15,
								color: C.ink,
								padding: '5px 12px',
								borderRadius: 999,
								border: `1px solid ${C.line}`,
								background: C.goldSoft,
								...enter(t, T.five + 0.15 * i, 0.6, 6, 3)
							}}
						>
							{r}
						</span>
					))}
				</div>
				<div style={{ position: 'absolute', left: 40, bottom: 30, display: 'grid', gap: 4 }}>
					<Cite size={15} style={enter(t, T.taiwanese - 0.2, 0.7, 6, 3)}>
						{REF.liang2016}
					</Cite>
					<Cite size={15} style={enter(t, T.altman - 0.2, 0.7, 6, 3)}>
						{REF.altman1968}, five-ratio Z-score
					</Cite>
					<Cite size={15} style={enter(t, T.earlier - 0.2, 0.7, 6, 3)}>
						{REF.qiu2020}, Ball Mapper of US firms
					</Cite>
				</div>
			</div>
			<CanvasLayer
				style={{ opacity: 1 - out }}
				draw={(ctx) => {
					drawField(ctx, LX + 40 + (CARD_W - 80 - FIELD_W) / 2, 73, FRAUD, 2.6, fIn, fHit, left);
					drawField(ctx, RX + 40 + (CARD_W - 80 - FIELD_W) / 2, 170, FAIL, 1.15, tIn, tHit, right);
				}}
			/>
		</AbsoluteFill>
	);
};
