/** "Let's see how we got there." The road ahead, then the site's mark. */
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { C, F } from '../../theme';
import { prog, enter, ease, easeInOut, easeOut } from '../../lib/anim';
import { Eyebrow, IconChip } from '../../components/ui';
import { TutorialIcon, MarketsIcon, FailureIcon, NetworkIcon, LaunderingIcon, IdeaIcon } from '../../icons';
import { T } from './timeline';

const STOPS = [
	{ icon: TutorialIcon, label: 'The tools' },
	{ icon: MarketsIcon, label: 'Markets' },
	{ icon: FailureIcon, label: 'Fraud and failure' },
	{ icon: NetworkIcon, label: 'Payment networks' },
	{ icon: LaunderingIcon, label: 'Laundering rings' },
	{ icon: IdeaIcon, label: 'What it means' }
];

export const Outro: React.FC<{ t: number }> = ({ t }) => {
	const a = T.lets + 0.2;
	if (t < a) return null;
	const line = prog(t, a + 0.1, a + 1.3, easeInOut);
	const road = 1 - prog(t, T.end - 1.75, T.end - 1.2, ease);
	const brand = prog(t, T.end - 1.55, T.end - 0.85, easeOut);
	const fade = prog(t, T.end - 0.6, T.end, ease);
	const X0 = 260,
		X1 = 1660,
		Y = 520;
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{ opacity: road }}>
				<div style={{ position: 'absolute', top: 330, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
					<Eyebrow size={18} style={{ letterSpacing: '0.32em' }}>
						The road ahead
					</Eyebrow>
				</div>
				<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
					<line x1={X0} x2={X0 + (X1 - X0) * line} y1={Y} y2={Y} stroke={C.lineStrong} strokeWidth={1.2} />
				</svg>
				{STOPS.map((s, i) => {
					const x = X0 + ((X1 - X0) * i) / (STOPS.length - 1);
					const on = prog(t, a + 0.15 + i * 0.17, a + 0.6 + i * 0.17, easeOut);
					return (
						<div
							key={s.label}
							style={{
								position: 'absolute',
								left: x - 110,
								top: Y - 23,
								width: 220,
								display: 'grid',
								justifyItems: 'center',
								gap: 18,
								opacity: on,
								transform: `translateY(${(1 - on) * 14}px)`
							}}
						>
							<div style={{ borderRadius: 14, boxShadow: `0 0 ${24 * on}px rgba(242, 205, 135, ${0.25 * on})`, background: C.bg1 }}>
								<IconChip icon={s.icon} size={46} />
							</div>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 28, color: C.ink, textAlign: 'center', lineHeight: 1.1 }}>{s.label}</div>
						</div>
					);
				})}
			</AbsoluteFill>
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: brand }}>
				<div style={{ display: 'grid', justifyItems: 'center', gap: 22, transform: `scale(${0.96 + 0.04 * brand})` }}>
					<Img src={staticFile('images/phifa-mark.svg')} style={{ width: 92, height: 92, borderRadius: 20, boxShadow: '0 0 40px rgba(242, 205, 135, 0.18)' }} />
					<div style={{ fontFamily: F.display, fontSize: 64, letterSpacing: '0.22em', color: C.goldBright, marginLeft: '0.22em' }}>phifa</div>
					<div style={{ fontFamily: F.ui, fontSize: 21, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.inkDim }}>
						Topology of finance &amp; accounting
					</div>
					<div style={{ fontFamily: F.mono, fontSize: 21, color: C.gold, marginTop: 8 }}>eliaboutorabi.github.io/phifa</div>
				</div>
			</AbsoluteFill>
			<AbsoluteFill style={{ background: C.bg0, opacity: fade }} />
		</AbsoluteFill>
	);
};
