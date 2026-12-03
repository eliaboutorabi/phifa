/**
 * "…loops in market returns before a crash, pockets where fraud and failure gather, cycles in
 * payment networks." Three panels in the style of the site's study cards, each with real data:
 * Study 1's landscape norm, Study 3's Ball Mapper, Study 5's playground economy.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F, ramp } from '../../theme';
import { prog, enter, ease, easeInOut } from '../../lib/anim';
import { Eyebrow, IconChip, panelStyle, Cite } from '../../components/ui';
import { REF } from '../../refs';
import { PaymentGraph } from '../../components/PaymentGraph';
import { MarketsIcon, FailureIcon, LaunderingIcon } from '../../icons';
import data from '../../data/intro.json';
import { T } from './timeline';

const W = 560,
	H = 590,
	FW = 500,
	FH = 290;
const XS = [80, 680, 1280];
const TOP = 270;

// ---- markets ---------------------------------------------------------------------------------
const year = (d: string) => {
	const [y, m, dd] = d.split('-').map(Number);
	return y + (m - 1) / 12 + (dd - 1) / 365;
};
const SPX = (data.markets.spx as [string, number][]).map(([d, v]) => [year(d), Math.log(v)] as const);
const NR = data.markets.norm as unknown as [string, number, number, number, number][];
const NORM = NR.map(([d, v]) => [year(d), Math.log(v)] as const);
const NORM_AVG = NR.map(([d, , m]) => [year(d), Math.log(m)] as const);
const Y0 = year('1996-01-01'),
	Y1 = year('2010-06-30');
const EV = Object.entries(data.markets.events as Record<string, string>).map(([k, d]) => [k, year(d)] as const);
const range = (s: readonly (readonly [number, number])[]) => {
	const v = s.map((p) => p[1]);
	return [Math.min(...v), Math.max(...v)] as const;
};
const RS = range(SPX),
	RN = range(NORM);
const path = (s: readonly (readonly [number, number])[], y0: number, h: number, r: readonly [number, number]) =>
	s
		.map(([x, y], i) => {
			const X = ((x - Y0) / (Y1 - Y0)) * FW;
			const Y = y0 + h - ((y - r[0]) / (r[1] - r[0])) * h;
			return `${i ? 'L' : 'M'}${X.toFixed(1)},${Y.toFixed(1)}`;
		})
		.join('');
const SPX_D = path(SPX, 34, 86, RS);
const NORM_D = path(NORM, 168, 112, RN);
const NORM_AVG_D = path(NORM_AVG, 168, 112, RN);

const Markets: React.FC<{ t: number; a: number }> = ({ t, a }) => {
	const u = prog(t, a + 0.25, a + 1.9, easeInOut);
	return (
		<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
			<defs>
				<clipPath id="mk-clip">
					<rect x={-2} y={-30} width={FW * u + 2} height={FH + 60} />
				</clipPath>
				<filter id="mk-glow" x="-10%" y="-30%" width="120%" height="160%">
					<feGaussianBlur stdDeviation="3" result="b" />
					<feMerge>
						<feMergeNode in="b" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
			</defs>
			{EV.map(([k, y]) => {
				const X = ((y - Y0) / (Y1 - Y0)) * FW;
				return (
					<g key={k} opacity={prog(t, a + 0.3, a + 0.9)}>
						<line x1={X} x2={X} y1={2} y2={FH - 14} stroke={C.inkFaint} strokeWidth={1} strokeDasharray="3 4" />
						<text x={X + 6} y={6} fill={C.inkFaint} fontFamily={F.ui} fontSize={14}>
							{k}
						</text>
					</g>
				);
			})}
			<text x={0} y={32} fill={C.gold} fontFamily={F.ui} fontSize={14}>
				S&amp;P 500
			</text>
			<text x={0} y={150} fill={C.rose} fontFamily={F.ui} fontSize={14}>
				landscape norm ‖λ‖₁
			</text>
			<g clipPath="url(#mk-clip)">
				<path d={SPX_D} fill="none" stroke={C.gold} strokeWidth={1.8} strokeLinejoin="round" />
				<path d={NORM_D} fill="none" stroke={C.rose} strokeWidth={1} strokeLinejoin="round" opacity={0.3} />
				<path d={NORM_AVG_D} fill="none" stroke={C.rose} strokeWidth={2.2} strokeLinejoin="round" filter="url(#mk-glow)" />
			</g>
			{[1996, 2000, 2004, 2008].map((y) => (
				<text key={y} x={((y - Y0) / (Y1 - Y0)) * FW} y={FH + 2} fill={C.inkGhost} fontFamily={F.ui} fontSize={13} textAnchor="middle">
					{y}
				</text>
			))}
		</svg>
	);
};

// ---- Ball Mapper ------------------------------------------------------------------------------
const BM = data.ballmapper;
const BN = BM.nodes as unknown as { xy: [number, number]; size: number; rate: number }[];
const BL = BM.links as [number, number][];
const bxy = (xy: [number, number]) => [FW / 2 + xy[0] * 205, FH / 2 + xy[1] * 136] as const;
const BXY = BN.map((n) => bxy(n.xy));
const BD = BN.map((n) => Math.hypot(n.xy[0], n.xy[1]));
const HOT = 0.18;

const BallMapper: React.FC<{ t: number; a: number }> = ({ t, a }) => {
	const s = t - a - 0.2;
	const shown = (i: number) => prog(s, BD[i] * 0.8, BD[i] * 0.8 + 0.35);
	return (
		<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
			<defs>
				<filter id="bm-glow" x="-100%" y="-100%" width="300%" height="300%">
					<feGaussianBlur stdDeviation="4" result="b" />
					<feMerge>
						<feMergeNode in="b" />
						<feMergeNode in="SourceGraphic" />
					</feMerge>
				</filter>
			</defs>
			<g>
				{BL.map(([i, j], k) => {
					const o = Math.min(shown(i), shown(j));
					if (o <= 0) return null;
					return (
						<line key={k} x1={BXY[i][0]} y1={BXY[i][1]} x2={BXY[j][0]} y2={BXY[j][1]} stroke={C.gold} strokeOpacity={0.09 * o} strokeWidth={0.7} />
					);
				})}
			</g>
			{BN.map((n, i) => {
				const o = shown(i);
				if (o <= 0) return null;
				const hot = n.rate >= HOT;
				const pulse = hot ? 0.5 + 0.5 * Math.sin((t - a) * 4 + i) : 0;
				return (
					<circle
						key={i}
						cx={BXY[i][0]}
						cy={BXY[i][1]}
						r={(1.8 + Math.sqrt(n.size) * 0.42) * (hot ? 1 + 0.25 * pulse : 1)}
						fill={ramp(n.rate / 0.3)}
						opacity={o * (hot ? 1 : 0.85)}
						filter={hot ? 'url(#bm-glow)' : undefined}
					/>
				);
			})}
		</svg>
	);
};

// ---- the panels -------------------------------------------------------------------------------
const Panel: React.FC<{
	t: number;
	a: number;
	x: number;
	icon: Parameters<typeof IconChip>[0]['icon'];
	tag: string;
	title: string;
	caption: string;
	cite?: React.ReactNode;
	children: React.ReactNode;
}> = ({ t, a, x, icon, tag, title, caption, cite, children }) => {
	const e = enter(t, a, 0.8, 40, 10);
	return (
		<div
			style={{
				position: 'absolute',
				left: x,
				top: TOP,
				width: W,
				height: H,
				padding: '28px 30px',
				boxSizing: 'border-box',
				...panelStyle,
				...e
			}}
		>
			<Eyebrow size={14}>
				<IconChip icon={icon} size={34} />
				{tag}
			</Eyebrow>
			<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 38, color: C.inkBright, margin: '14px 0 16px', lineHeight: 1.05 }}>
				{title}
			</div>
			<div style={{ height: FH }}>{children}</div>
			<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 26, lineHeight: 1.4 }}>{caption}</div>
			{cite && <Cite style={{ marginTop: 12 }}>{cite}</Cite>}
		</div>
	);
};

export const Promise: React.FC<{ t: number }> = ({ t }) => {
	const a1 = T.loops - 0.25,
		a2 = T.pockets - 0.25,
		a3 = T.cycles - 0.25;
	if (t < a1 - 0.1) return null;
	// recede and leave as the question's slide comes in
	const back = prog(t, T.ask - 0.45, T.ask + 0.35, ease);
	const gone = prog(t, T.ask - 0.35, T.ask + 0.35, ease);
	if (gone >= 1) return null;
	return (
		<AbsoluteFill
			style={{
				opacity: (1 - 0.82 * back) * (1 - gone),
				transform: `scale(${1 - 0.06 * back}) translateY(${40 * back}px)`,
				filter: back > 0 ? `blur(${7 * back}px)` : undefined
			}}
		>
			<div style={{ position: 'absolute', top: 166, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a1 - 0.1, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					The promise
				</Eyebrow>
			</div>
			<Panel t={t} a={a1} x={XS[0]} icon={MarketsIcon} tag="Markets" title="Loops before a crash?" caption={`S&P 500 and the landscape norm of four US indices’ returns (${data.markets.window}-day windows, bold: ${data.markets.smooth}-day mean)`} cite={<>After {REF.gidea2018}; landscapes: {REF.bubenik2015}</>}>
				<Markets t={t} a={a1} />
			</Panel>
			<Panel t={t} a={a2} x={XS[1]} icon={FailureIcon} tag="Fraud and failure" title="Pockets of fraud and failure?" caption={`Ball Mapper of ${BM.firms.toLocaleString('en-US')} Taiwanese firms, coloured by failure rate`} cite={<>Data: {REF.liang2016}. Ball Mapper: {REF.dlotko2019}; after {REF.qiu2020}</>}>
				<BallMapper t={t} a={a2} />
			</Panel>
			<Panel t={t} a={a3} x={XS[2]} icon={LaunderingIcon} tag="Payments" title="Money that goes round?" caption="A toy payment window with a planted ring of five accounts" cite={<>The ring playground of this paper’s Study 5</>}>
				<svg width={FW} height={FH} style={{ overflow: 'visible' }}>
					<PaymentGraph t={t} id="pp" scale={212} cx={FW / 2} cy={FH / 2} reveal={prog(t, a3 + 0.15, a3 + 1.5)} />
				</svg>
			</Panel>
		</AbsoluteFill>
	);
};
