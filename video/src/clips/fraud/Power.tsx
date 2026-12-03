/**
 * "This is not proof that nothing else is there. At the scale of the Taiwanese data, the tests would
 * usually catch a strong pocket of risk, but a moderate one, or a small safe region, could still hide.
 * On the rarer misstatements, their power is likely lower, and unmeasured."
 *
 * The power of the linear-score null at the configuration of the Taiwanese data
 * (results/taiwan_power.json, the paper's Table 8): the share of 200 simulated samples in which each
 * test rejects, with in-sample and cross-fitted score bins.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D } from './data';

const PW = D.power;
const CW = 210,
	RH = 84,
	LW = 470,
	W = LW + CW * PW.cols.length,
	X0 = (1920 - W) / 2,
	Y0 = 330;

export const Power: React.FC<{ t: number }> = ({ t }) => {
	const a = T.proof - 0.5;
	const out = prog(t, T.predict - 0.7, T.predict - 0.1, ease);
	if (t < a || out >= 1) return null;
	const table = prog(t, T.scale - 0.4, T.scale + 0.8, easeOut);
	const hl = [0, prog(t, T.strong - 0.3, T.strong + 0.4), prog(t, T.moderate - 0.3, T.moderate + 0.4), prog(t, T.safe - 0.3, T.safe + 0.4), prog(t, T.safe - 0.1, T.safe + 0.6)];
	const p = (v: number | null) => (v === null ? '' : Math.round(100 * v).toString());
	const minP = Math.min(...PW.observed.flatMap((c) => c.filter((v): v is number => v !== null)));
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					The limits of the test
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', top: 186, width: '100%', textAlign: 'center', fontFamily: F.elegant, fontWeight: 600, fontSize: 52, color: C.inkBright, ...enter(t, T.proof - 0.1, 0.8, 12, 5) }}>
				Not proof that nothing else is there
			</div>
			<div style={{ position: 'absolute', left: X0, top: Y0 - 40, width: W, opacity: table }}>
				<div style={{ display: 'flex', fontFamily: F.ui, fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.inkFaint }}>
					<span style={{ width: LW }}>Planted in the {D.tw.n.toLocaleString('en-US')} firms</span>
					{PW.cols.map((c) => (
						<span key={c} style={{ width: CW, textAlign: 'center' }}>
							{c}
						</span>
					))}
				</div>
			</div>
			{PW.rows.map((r, i) => {
				const on = prog(t, T.scale - 0.2 + 0.18 * i, T.scale + 0.6 + 0.18 * i, easeOut);
				const best = Math.max(...r.cells.flat().filter((v): v is number => v !== null));
				return (
					<div key={r.label} style={{ position: 'absolute', left: X0, top: Y0 + i * RH, width: W, height: RH - 10, display: 'flex', alignItems: 'center', opacity: on, transform: `translateY(${(1 - on) * 10}px)` }}>
						<div style={{ position: 'absolute', inset: 0, ...panelStyle, borderRadius: 12, opacity: 0.3 + 0.7 * hl[i], border: `1px solid ${hl[i] > 0.5 ? C.line : C.lineFaint}` }} />
						<span style={{ position: 'relative', width: LW, paddingLeft: 26, boxSizing: 'border-box', fontFamily: F.ui, fontSize: 19, color: i === 0 ? C.inkDim : C.ink }}>{r.label}</span>
						{r.cells.map(([v1, v2], j) => {
							const top = Math.max(v1, v2 ?? 0);
							const strong = top >= 0.8;
							return (
								<span key={j} style={{ position: 'relative', width: CW, textAlign: 'center', fontFamily: F.elegant, fontWeight: 600, fontSize: 34, color: i === 0 ? C.inkDim : strong ? C.goldBright : top === best && top >= 0.3 ? C.ink : C.inkDim }}>
									<span style={{ position: 'absolute', left: 30, right: 30, top: -10, bottom: -10, borderRadius: 8, background: C.gold, opacity: i === 0 ? 0 : 0.28 * top }} />
									<span style={{ position: 'relative' }}>
										{p(v1)}
										{v2 !== null && <span style={{ color: C.inkFaint, fontSize: 26 }}> · {p(v2)}</span>}
									</span>
								</span>
							);
						})}
					</div>
				);
			})}
			<div style={{ position: 'absolute', left: X0, top: Y0 + 5 * RH + 6, width: W, display: 'flex', justifyContent: 'space-between', fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: table }}>
				<span>% of {PW.reps} simulated samples in which the test rejects at 5%: in-sample · cross-fitted score bins</span>
				<span style={{ ...enter(t, T.hide - 0.6, 0.8, 0, 3) }}>
					On the real failures, no test rejects: smallest <span style={{ fontStyle: 'italic' }}>p</span> = {minP.toFixed(2)}
				</span>
			</div>
			<div style={{ position: 'absolute', left: X0, top: Y0 + 5 * RH + 60, width: W, textAlign: 'center', fontFamily: F.body, fontStyle: 'italic', fontSize: 24, color: C.inkDim, ...enter(t, T.rarer - 0.1, 0.8, 8, 3) }}>
				On the rarer misstatements, with runs of dependent firm-years, the power is likely lower, and unmeasured.
			</div>
		</AbsoluteFill>
	);
};
