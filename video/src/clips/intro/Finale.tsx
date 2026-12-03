/**
 * "In the fifth, where money moves in a circle, it finally helps." The fifth card opens into a
 * conceptual slide (money going round a ring of banks), with Study 5's headline gains from
 * results/aml.json, read exactly as the landing page reads them, and the data's sources.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F } from '../../theme';
import { prog, enter, ease, easeInOut, lerp } from '../../lib/anim';
import { Eyebrow, IconChip, panelStyle, Cite } from '../../components/ui';
import { ConceptSlide } from '../../components/ConceptSlide';
import { LaunderingIcon } from '../../icons';
import { REF } from '../../refs';
import data from '../../data/intro.json';
import { CARD, cardX } from './Studies';
import { T } from './timeline';

const S5 = data.study5;
const sg = (v: number, d = 2) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}`;
const f2 = (v: number) => v.toFixed(2);

const FROM = { x: cardX(4), y: CARD.top - 14, w: CARD.w, h: CARD.h };
const TO = { x: 0, y: 0, w: 1920, h: 1080 };

export const Finale: React.FC<{ t: number }> = ({ t }) => {
	const a = T.money - 0.3;
	if (t < a) return null;
	const out = prog(t, T.lets - 0.45, T.lets + 0.2, ease);
	if (out >= 1) return null;
	// the card grows to the full frame and dissolves into the slide
	const g = prog(t, a, a + 0.9, easeInOut);
	const card = 1 - prog(t, a + 0.55, a + 1.1, ease);
	const R = {
		x: lerp(FROM.x, TO.x, g),
		y: lerp(FROM.y, TO.y, g),
		w: lerp(FROM.w, TO.w, g),
		h: lerp(FROM.h, TO.h, g)
	};
	const X = 1265;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<ConceptSlide t={t} src="images/concept-ring.png" a={a + 0.35} b={T.lets - 0.45} fade={0.6} origin="30% 55%" textSide="right" />
			{card > 0 && (
				<div
					style={{
						position: 'absolute',
						left: R.x,
						top: R.y,
						width: R.w,
						height: R.h,
						...panelStyle,
						borderRadius: lerp(18, 0, g),
						border: `1px solid rgba(242, 141, 182, ${0.6 * (1 - g)})`,
						opacity: card
					}}
				/>
			)}
			<div style={{ position: 'absolute', left: X, top: 200, width: 560 }}>
				<Eyebrow size={16} style={enter(t, a + 0.75, 0.7)}>
					<IconChip icon={LaunderingIcon} size={40} color={C.rose} bg={C.roseSoft} />
					Study 5 · Laundering rings
				</Eyebrow>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 72, lineHeight: 1.02, color: C.inkBright, margin: '24px 0 34px', ...enter(t, a + 0.9, 0.8, 18, 8) }}>
					Money that
					<br />
					comes back
				</div>
				<div style={enter(t, T.helps - 0.2, 0.8, 20, 10)}>
					<div
						style={{
							fontFamily: F.elegant,
							fontWeight: 600,
							fontSize: 150,
							lineHeight: 0.95,
							color: C.goldBright,
							letterSpacing: '-0.01em',
							textShadow: '0 0 50px rgba(242, 205, 135, 0.25)'
						}}
					>
						{sg(S5.cyclicAml.d)}
					</div>
					<div style={{ fontFamily: F.ui, fontSize: 20, lineHeight: 1.5, color: C.inkDim, marginTop: 16, maxWidth: 540 }}>
						average precision that topology adds on laundering that goes round, on AMLworld (95% interval {f2(S5.cyclicAml.lo)} to {f2(S5.cyclicAml.hi)}); {sg(S5.cyclicTx.d)} on TransXion
					</div>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 17, lineHeight: 1.5, color: C.inkFaint, marginTop: 20, maxWidth: 560, ...enter(t, T.helps + 0.35, 0.8, 12, 6) }}>
					Over all laundering, a few points: {sg(S5.allAml.d)} and {sg(S5.allTx.d)}. Synthetic data, bagged ensembles, intervals that resample laundering schemes.
				</div>
				<Cite size={15} style={{ marginTop: 22, ...enter(t, T.helps + 0.5, 0.8, 8, 4) }}>
					AMLworld: {REF.altman2023} · TransXion: {REF.chen2026}
				</Cite>
			</div>
		</AbsoluteFill>
	);
};
