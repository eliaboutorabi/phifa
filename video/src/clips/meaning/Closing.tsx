/**
 * The paper's discussion and conclusion (sec_discussion.tex):
 *
 * Burden: "None of this makes topology useless. It makes the burden of proof clear. A null model that
 * keeps what the claim takes as given. A statistic with the power to reject it. And a test of what
 * topology adds to honest baselines, with splits in time, and intervals that respect how the data
 * depend on each other."
 * Standards: "The paper turns this into seven standards, from second-moment controls to strict
 * causality and placebo checks." (the seven minimum standards of the discussion)
 * NextTest: "The next test belongs on real data: general ledgers and payment registers, where money
 * can return to where it came from, and where no one yet knows how often it does."
 * Thanks: "Thank you for watching. The paper, its code and an interactive companion are linked below."
 */
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { C, F } from '../../theme';
import { prog, ease, easeOut, enter } from '../../lib/anim';
import { Eyebrow, Iridescent, IconChip, panelStyle } from '../../components/ui';
import { ConceptSlide } from '../../components/ConceptSlide';
import { PaperIcon, CodeIcon, LaunderingIcon } from '../../icons';
import { T } from './timeline';

const fadeOut = (t: number, b: number) => prog(t, b - 0.6, b, ease);

// ---- the burden of proof -------------------------------------------------------------------------
const PARTS = [
	{ n: '1', h: 'A null model', s: 'that keeps what the claim takes as given', at: T.nullModel },
	{ n: '2', h: 'A statistic', s: 'with the power to reject it', at: T.statistic },
	{ n: '3', h: 'A test against honest baselines', s: 'with splits in time, and intervals that respect how the data depend on each other', at: T.test }
];

export const Burden: React.FC<{ t: number }> = ({ t }) => {
	const a = T.useless - 0.3;
	const out = fadeOut(t, T.seven - 0.1);
	if (t < a || out >= 1) return null;
	const W = 470,
		G = 40,
		X0 = (1920 - 3 * W - 2 * G) / 2;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 170, width: '100%', display: 'grid', justifyItems: 'center', textAlign: 'center' }}>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 34, color: C.inkDim, ...enter(t, T.useless, 0.8, 10, 4) }}>None of this makes topology useless.</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 72, lineHeight: 1.1, color: C.inkBright, marginTop: 22, ...enter(t, T.burden - 0.1, 0.9, 14, 6) }}>
					It makes the <Iridescent>burden of proof</Iridescent> clear.
				</div>
			</div>
			{PARTS.map((p, i) => {
				const on = prog(t, p.at - 0.4, p.at + 0.5, easeOut);
				return (
					<div
						key={p.n}
						style={{
							position: 'absolute',
							left: X0 + i * (W + G),
							top: 470,
							width: W,
							height: 330,
							...panelStyle,
							opacity: on,
							transform: `translateY(${(1 - on) * 16}px)`
						}}
					>
						<div style={{ position: 'absolute', left: 40, top: 30, right: 36 }}>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 84, lineHeight: 1, color: C.gold, opacity: 0.85 }}>{p.n}</div>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright, marginTop: 18, lineHeight: 1.1 }}>{p.h}</div>
							<div style={{ fontFamily: F.ui, fontSize: 18, color: C.inkDim, marginTop: 14, lineHeight: 1.55 }}>
								{i < 2 ? (
									p.s
								) : (
									<>
										with <span style={{ color: t >= T.splits - 0.2 ? C.inkBright : C.inkDim }}>splits in time</span>, and{' '}
										<span style={{ color: t >= T.intervals - 0.2 ? C.inkBright : C.inkDim }}>intervals that respect how the data depend on each other</span>
									</>
								)}
							</div>
						</div>
					</div>
				);
			})}
		</AbsoluteFill>
	);
};

// ---- seven standards -------------------------------------------------------------------------------
const STANDARDS = [
	{ h: 'A null that matches the claim', at: 0 },
	{ h: 'Second-moment controls', at: T.secondMoment },
	{ h: 'Strict causality', at: T.causality },
	{ h: 'Placebo calibration of trend statistics', at: T.placebo },
	{ h: 'Simple and geometric baselines', at: 0 },
	{ h: 'Parameter transparency', at: 0 },
	{ h: 'Benchmark protocols', at: 0 }
];

export const Standards: React.FC<{ t: number }> = ({ t }) => {
	const a = T.seven - 0.4;
	const out = fadeOut(t, T.next - 0.1);
	if (t < a || out >= 1) return null;
	return (
		<AbsoluteFill style={{ opacity: 1 - out, filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					<IconChip icon={PaperIcon} size={34} />
					From the paper
				</Eyebrow>
			</div>
			<div style={{ position: 'absolute', top: 200, width: '100%', textAlign: 'center', fontFamily: F.elegant, fontWeight: 600, fontSize: 60, color: C.inkBright, ...enter(t, a + 0.1, 0.8, 12, 5) }}>
				Seven minimum standards
			</div>
			<div style={{ position: 'absolute', left: 400, top: 380, width: 1200, display: 'grid', gridTemplateColumns: '1fr 1fr', gridAutoFlow: 'column', gridTemplateRows: 'repeat(4, 96px)', columnGap: 80 }}>
				{STANDARDS.map((s, i) => {
					const on = prog(t, T.seven + 0.2 + 0.22 * i, T.seven + 0.8 + 0.22 * i, easeOut);
					const hl = s.at ? prog(t, s.at - 0.3, s.at + 0.3) : 0;
					return (
						<div key={s.h} style={{ display: 'flex', alignItems: 'baseline', gap: 26, opacity: on, transform: `translateY(${(1 - on) * 10}px)` }}>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 52, color: C.gold, width: 34, textAlign: 'right', opacity: 0.6 + 0.4 * hl }}>{i + 1}</div>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 36, color: hl > 0.5 ? C.goldBright : C.inkBright, lineHeight: 1.15 }}>{s.h}</div>
						</div>
					);
				})}
			</div>
		</AbsoluteFill>
	);
};

// ---- the next test -----------------------------------------------------------------------------------
export const NextTest: React.FC<{ t: number }> = ({ t }) => {
	const a = T.next - 0.4;
	const b = T.thanks - 0.4;
	if (t < a || t > b + 0.8) return null;
	const X = 1235;
	const out = prog(t, b, b + 0.6, ease);
	return (
		<AbsoluteFill>
			<ConceptSlide t={t} src="images/concept-ring.png" a={a} b={b} fade={0.7} origin="30% 55%" textSide="right" />
			<div style={{ position: 'absolute', left: X, top: 230, width: 590, opacity: 1 - out }}>
				<Eyebrow size={16} style={enter(t, a + 0.4, 0.7)}>
					<IconChip icon={LaunderingIcon} size={40} color={C.rose} bg={C.roseSoft} />
					The next test
				</Eyebrow>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 70, lineHeight: 1.04, color: C.inkBright, margin: '26px 0 30px', ...enter(t, T.ledgers - 0.6, 0.8, 16, 7) }}>
					Real ledgers and payment registers
				</div>
				<div style={{ fontFamily: F.body, fontStyle: 'italic', fontSize: 26, lineHeight: 1.4, color: C.inkDim, ...enter(t, T.returnTo - 0.3, 0.8, 10, 4) }}>
					where money can return to where it came from,
				</div>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 42, lineHeight: 1.2, marginTop: 22, textWrap: 'balance', ...enter(t, T.knows - 0.6, 0.9, 12, 5) }}>
					<Iridescent>and no one yet knows how often it does.</Iridescent>
				</div>
				<div style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 1.6, color: C.inkFaint, marginTop: 34, ...enter(t, T.knows + 1.0, 0.8, 6, 3) }}>
					with the rewiring null, the intermediary attack and the ensembles of Study 5
				</div>
			</div>
		</AbsoluteFill>
	);
};

// ---- thank you -------------------------------------------------------------------------------------
export const Thanks: React.FC<{ t: number }> = ({ t }) => {
	const a = T.thanks - 0.3;
	if (t < a) return null;
	const brand = prog(t, T.linked - 0.4, T.linked + 0.6, easeOut);
	const fade = prog(t, T.end - 0.9, T.end, ease);
	const links = [
		{ icon: PaperIcon, l: 'The paper and the interactive companion', u: 'eliaboutorabi.github.io/phifa', at: T.linked + 0.6 },
		{ icon: CodeIcon, l: 'The code, data pipeline and results', u: 'github.com/eliaboutorabi/phifa', at: T.linked + 1.6 }
	];
	return (
		<AbsoluteFill>
			<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
				<div style={{ display: 'grid', justifyItems: 'center', gap: 20, transform: 'translateY(-40px)' }}>
					<div style={{ ...enter(t, a + 0.1, 0.9, 12, 5) }}>
						<Img src={staticFile('images/phifa-mark.svg')} style={{ width: 84, height: 84, borderRadius: 18, boxShadow: '0 0 40px rgba(242, 205, 135, 0.18)' }} />
					</div>
					<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 76, color: C.inkBright, ...enter(t, a + 0.3, 0.9, 14, 6) }}>Thank you for watching.</div>
					<div style={{ fontFamily: F.ui, fontSize: 18, letterSpacing: '0.24em', textTransform: 'uppercase', color: C.gold, opacity: brand }}>What does topology add?</div>
					<div style={{ display: 'flex', gap: 40, marginTop: 40 }}>
						{links.map((k) => (
							<div key={k.u} style={{ ...panelStyle, padding: '22px 30px', display: 'flex', alignItems: 'center', gap: 18, ...enter(t, k.at - 0.5, 0.8, 10, 4) }}>
								<IconChip icon={k.icon} size={44} />
								<div>
									<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim }}>{k.l}</div>
									<div style={{ fontFamily: F.mono, fontSize: 21, color: C.goldBright, marginTop: 6 }}>{k.u}</div>
								</div>
							</div>
						))}
					</div>
				</div>
			</AbsoluteFill>
			<AbsoluteFill style={{ background: C.bg0, opacity: fade }} />
		</AbsoluteFill>
	);
};
