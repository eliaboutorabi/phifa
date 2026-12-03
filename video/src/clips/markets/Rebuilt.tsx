/**
 * "We rebuilt the study on nearly thirty-five years of data, and on nine more markets, from
 * European indices to Bitcoin." The ten universes of Study 1 (results/markets_panel.json).
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, panelStyle } from '../../components/ui';
import { T } from './timeline';
import { D } from './chart';

const U = D.universes;
const tick = (s: string) => s.replace('^', '').replace('-USD', '');

export const Rebuilt: React.FC<{ t: number }> = ({ t }) => {
	const a = T.rebuilt - 0.3;
	const out = prog(t, T.first - 0.7, T.first, ease);
	if (t < a || out >= 1) return null;
	const CW = 300,
		CH = 158,
		G = 30,
		L = (1920 - 5 * CW - 4 * G) / 2;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					Study 1 · ten markets
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', top: 210, width: '100%', textAlign: 'center', fontFamily: F.elegant, fontWeight: 600, fontSize: 52, color: C.inkBright, ...enter(t, T.years - 0.3, 0.8, 12, 5) }}>
				{D.start.slice(0, 4)}–{D.end.slice(0, 4)} · {D.nWindows.toLocaleString('en-US')} windows of 50 days
			</div>
			{U.map((u, i) => {
				const first = i === 0;
				const on = first ? prog(t, T.rebuilt - 0.1, T.rebuilt + 0.6, easeOut) : prog(t, T.nine - 0.3 + 0.13 * i, T.nine + 0.35 + 0.13 * i, easeOut);
				const col = i % 5,
					row = Math.floor(i / 5);
				return (
					<div
						key={u.key}
						style={{
							position: 'absolute',
							left: L + col * (CW + G),
							top: 380 + row * (CH + G),
							width: CW,
							height: CH,
							boxSizing: 'border-box',
							padding: '22px 24px',
							...panelStyle,
							border: `1px solid ${first ? C.lineStrong : C.lineFaint}`,
							opacity: on,
							transform: `translateY(${(1 - on) * 16}px)`
						}}
					>
						<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 29, color: first ? C.goldBright : C.inkBright, lineHeight: 1.1 }}>{u.label}</div>
						<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 10 }}>
							{u.start.slice(0, 4)}–{u.end.slice(0, 4)} · <span style={{ fontStyle: 'italic', fontFamily: F.body }}>m</span> = {u.dim}
						</div>
						<div style={{ fontFamily: F.mono, fontSize: 12.5, color: C.inkFaint, marginTop: 10, lineHeight: 1.5 }}>{u.tickers.map(tick).join(' · ')}</div>
						{first && (
							<div style={{ position: 'absolute', right: 18, top: 16, fontFamily: F.ui, fontSize: 12, letterSpacing: '0.16em', textTransform: 'uppercase', color: C.gold }}>
								Gidea &amp; Katz
							</div>
						)}
					</div>
				);
			})}
			<div style={{ position: 'absolute', top: 780, width: '100%', textAlign: 'center', fontFamily: F.ui, fontSize: 17, color: C.inkFaint, ...enter(t, T.bitcoin - 0.2, 0.8, 8, 4) }}>
				<span style={{ fontStyle: 'italic', fontFamily: F.body }}>m</span>: the dimension of each window’s cloud. Delay embeddings: one series, dimension 4, lag 1.
			</div>
		</AbsoluteFill>
	);
};
