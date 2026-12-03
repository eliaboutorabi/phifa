/**
 * "The second tool draws maps. Ball Mapper covers the data with balls of one radius, and joins two
 * balls that share a point. Colour each ball by its rate of fraud or failure, and the map shows
 * where risk gathers." The engine's greedy ε-net on a labelled toy cloud, step by step, then the
 * map of the Taiwanese firms of Study 3 from the intro.
 */
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, F, ramp } from '../../theme';
import { prog, ease, easeOut, easeInOut, enter, lerp } from '../../lib/anim';
import { Eyebrow, Cite } from '../../components/ui';
import { REF } from '../../refs';
import data from '../../data/tools.json';
import intro from '../../data/intro.json';
import { T } from './timeline';

const B = data.toyBM;
const PTS = B.points as [number, number][];
const Y = B.y as number[];
const NODES = B.nodes as { c: number; size: number; rate: number }[];
const LINKS = B.links as [number, number][];
const MAXR = Math.max(...NODES.map((n) => n.rate));
const TW = intro.ballmapper;
const TWN = TW.nodes as unknown as { xy: [number, number]; size: number; rate: number }[];
const TWL = TW.links as [number, number][];

export const BallMapperScene: React.FC<{ t: number }> = ({ t }) => {
	const a = T.second - 0.35;
	const out = prog(t, T.pictures - 0.6, T.pictures, ease);
	if (t < a || out >= 1) return null;

	// the toy map moves aside for the real one
	const aside = prog(t, T.risk - 0.4, T.risk + 0.6, easeInOut);
	const SC = lerp(340, 205, aside);
	const CX = lerp(960, 470, aside),
		CY = 640;
	const px = ([x, y]: readonly [number, number]) => [CX + x * SC, CY - (y - 0.1) * SC] as const;
	const P = PTS.map(px);
	const pts = prog(t, T.ballMapper - 0.3, T.ballMapper + 0.6, easeOut);
	const coverA = T.ballMapper + 0.7,
		coverB = T.radius + 0.6;
	const ballOn = (i: number) => prog(t, lerp(coverA, coverB, i / NODES.length), lerp(coverA, coverB, i / NODES.length) + 0.35, easeOut);
	const links = prog(t, T.joins - 0.1, T.sharePoint + 0.2, easeOut);
	const graph = prog(t, T.sharePoint, T.colour, easeInOut); // balls give way to nodes
	const colour = prog(t, T.colour + 0.2, T.colour + 1.4, easeOut);
	const real = prog(t, T.risk - 0.1, T.risk + 0.9, easeOut);
	const r = B.eps * SC;

	return (
		<AbsoluteFill style={{ opacity: prog(t, a, a + 0.6) * (1 - out), filter: out > 0 ? `blur(${5 * out}px)` : undefined }}>
			<div style={{ position: 'absolute', top: 120, width: '100%', display: 'grid', justifyItems: 'center', ...enter(t, a, 0.7) }}>
				<Eyebrow size={17} style={{ letterSpacing: '0.3em' }}>
					The second tool · Ball Mapper
				</Eyebrow>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{/* the cover: one ball of radius ε around each greedy centre */}
				<g opacity={1 - graph}>
					{NODES.map((n, i) => {
						const u = ballOn(i);
						if (u <= 0) return null;
						const [x, y] = P[n.c];
						return (
							<g key={`ball${i}`} opacity={u}>
								<circle cx={x} cy={y} r={r * (0.6 + 0.4 * u)} fill="rgba(216, 178, 110, 0.07)" stroke={C.gold} strokeOpacity={0.45} strokeWidth={1.2} />
								<circle cx={x} cy={y} r={4.5} fill={C.goldBright} />
							</g>
						);
					})}
				</g>
				{/* the points: ivory, then coloured by their label */}
				{P.map(([x, y], i) => (
					<circle
						key={`p${i}`}
						cx={x}
						cy={y}
						r={lerp(3.2, 2.6, aside)}
						fill={Y[i] && colour > 0.5 ? C.rose : C.ink}
						opacity={pts * lerp(0.85, 0.28, graph) * (Y[i] ? lerp(1, 2.2, colour) : 1)}
					/>
				))}
				{/* links between balls that share a point */}
				{LINKS.map(([s, d], i) => {
					const [x1, y1] = P[NODES[s].c],
						[x2, y2] = P[NODES[d].c];
					const u = prog(links, i / LINKS.length / 1.4, i / LINKS.length / 1.4 + 0.3);
					return <line key={`l${i}`} x1={x1} y1={y1} x2={lerp(x1, x2, u)} y2={lerp(y1, y2, u)} stroke={C.goldBright} strokeOpacity={0.55} strokeWidth={1.6} />;
				})}
				{/* the nodes of the graph, sized by their points, coloured by their outcome rate */}
				{NODES.map((n, i) => {
					const [x, y] = P[n.c];
					const rr = lerp(7, 5, aside) + Math.sqrt(n.size) * lerp(2.2, 1.4, aside);
					return (
						<circle
							key={`n${i}`}
							cx={x}
							cy={y}
							r={rr * graph}
							fill={colour > 0 ? ramp((n.rate / MAXR) * colour) : C.bg3}
							stroke={C.goldBright}
							strokeOpacity={0.6}
							strokeWidth={1.2}
						/>
					);
				})}
				{/* the real map: Study 3's firms */}
				{real > 0 && (
					<g opacity={real} transform={`translate(${1370}, ${600}) scale(${0.9 + 0.1 * real})`}>
						{TWL.map(([s, d], i) => (
							<line
								key={`tl${i}`}
								x1={TWN[s].xy[0] * 330}
								y1={TWN[s].xy[1] * 230}
								x2={TWN[d].xy[0] * 330}
								y2={TWN[d].xy[1] * 230}
								stroke="rgba(216, 178, 110, 0.13)"
								strokeWidth={0.6}
							/>
						))}
						{TWN.map((n, i) => (
							<circle key={`tn${i}`} cx={n.xy[0] * 330} cy={n.xy[1] * 230} r={2.8 + Math.sqrt(n.size) * 0.62} fill={ramp(n.rate / 0.3)} />
						))}
					</g>
				)}
			</svg>
			{/* legend and labels */}
			<div style={{ position: 'absolute', left: lerp(760, 330, aside), top: 900, display: 'flex', alignItems: 'center', gap: 14, fontFamily: F.ui, fontSize: 16, color: C.inkDim, opacity: colour }}>
				<span>outcome rate</span>
				<span style={{ width: 160, height: 8, borderRadius: 4, background: `linear-gradient(90deg, ${C.ramp.join(', ')})` }} />
				<span>high</span>
			</div>
			<div style={{ position: 'absolute', left: 300, top: 850, fontFamily: F.ui, fontSize: 16, letterSpacing: '0.14em', textTransform: 'uppercase', color: C.inkFaint, opacity: aside }}>
				toy data, <span style={{ textTransform: 'none' }}>ε = {B.eps}</span>
			</div>
			<div style={{ position: 'absolute', left: 1040, top: 850, width: 680, display: 'grid', gap: 10, ...enter(t, T.risk + 0.3, 0.8, 10, 4) }}>
				<div style={{ fontFamily: F.ui, fontSize: 19, color: C.ink, lineHeight: 1.4 }}>
					{TW.firms.toLocaleString('en-US')} Taiwanese firms, coloured by failure rate (Study 3)
				</div>
				<Cite size={15}>
					Data: {REF.liang2016}. Ball Mapper: {REF.dlotko2019}; after {REF.qiu2020}
				</Cite>
			</div>
		</AbsoluteFill>
	);
};
