/**
 * "We give topology every chance. Exact cycle counts, the features of the strongest non-neural
 * baseline, see rings up to five steps long. Three constructions have no cap on a ring's length:
 * strongly connected components, the shortest way back, and the Hodge decomposition, which splits the
 * flow of money into a part that runs downhill and a part that goes round."
 *
 * The Hodge panels are computed, not drawn by hand: a toy flow on five transfers is split by least
 * squares into the gradient of a potential over accounts (downhill) and the rest (round), as the
 * paper's features split each window's net flow.
 */
import React from 'react';
import { C, F } from '../../theme';
import { prog, easeOut, enter } from '../../lib/anim';
import { Cite, panelStyle } from '../../components/ui';
import { REF } from '../../refs';
import { Scene, Arrowhead } from './kit';
import { T } from './timeline';

// ---- the toy flow and its Hodge decomposition --------------------------------------------------
const NODES: [number, number][] = [
	[34, 100],
	[148, 30],
	[148, 170],
	[262, 100]
];
/** transfers s -> d with their net amounts */
const EDGES: [number, number, number][] = [
	[0, 1, 3],
	[1, 2, 1.5],
	[2, 0, 1],
	[1, 3, 1.5],
	[2, 3, 0.5]
];

/** f = Bφ + r with (Bφ)_e = φ_s − φ_d, so positive gradient flow runs from high φ to low */
function hodge() {
	const n = NODES.length;
	// normal equations L φ = Bᵀ f, grounded at the last node
	const L = Array.from({ length: n }, () => new Array(n).fill(0));
	const rhs = new Array(n).fill(0);
	for (const [s, d, f] of EDGES) {
		L[s][s] += 1;
		L[d][d] += 1;
		L[s][d] -= 1;
		L[d][s] -= 1;
		rhs[s] += f;
		rhs[d] -= f;
	}
	const m = n - 1;
	const A = L.slice(0, m).map((r, i) => [...r.slice(0, m), rhs[i]]);
	for (let i = 0; i < m; i++) {
		let p = i;
		for (let k = i + 1; k < m; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
		[A[i], A[p]] = [A[p], A[i]];
		for (let k = 0; k < m; k++) {
			if (k === i) continue;
			const c = A[k][i] / A[i][i];
			for (let j = i; j <= m; j++) A[k][j] -= c * A[i][j];
		}
	}
	const phi = [...A.map((r, i) => r[m] / r[i]), 0];
	const grad = EDGES.map(([s, d]) => phi[s] - phi[d]);
	const round = EDGES.map(([, , f], e) => f - grad[e]);
	return { phi, grad, round };
}
const H = hodge();
const PHI_HI = Math.max(...H.phi),
	PHI_LO = Math.min(...H.phi);

const MiniFlow: React.FC<{ x: number; y: number; vals: number[]; color: string; on: number; id: string; potential?: boolean }> = ({
	x,
	y,
	vals,
	color,
	on,
	id,
	potential
}) => (
	<g opacity={on}>
		<defs>
			<Arrowhead id={id} color={color} size={11} />
		</defs>
		{EDGES.map(([s, d], e) => {
			const v = vals[e];
			if (Math.abs(v) < 0.04) return null;
			const [p, q] = v >= 0 ? [s, d] : [d, s];
			const A = NODES[p],
				B = NODES[q];
			const len = Math.hypot(B[0] - A[0], B[1] - A[1]);
			const ux = (B[0] - A[0]) / len,
				uy = (B[1] - A[1]) / len;
			const r0 = 13,
				r1 = 15;
			return (
				<line
					key={e}
					x1={x + A[0] + ux * r0}
					y1={y + A[1] + uy * r0}
					x2={x + B[0] - ux * r1}
					y2={y + B[1] - uy * r1}
					stroke={color}
					strokeWidth={1.2 + 1.9 * Math.abs(v)}
					strokeLinecap="round"
					markerEnd={`url(#${id})`}
					opacity={0.9}
				/>
			);
		})}
		{NODES.map(([nx, ny], i) => {
			const u = potential ? (H.phi[i] - PHI_LO) / (PHI_HI - PHI_LO) : 0.5;
			return (
				<circle key={i} cx={x + nx} cy={y + ny} r={9} fill={potential ? (u > 0.5 ? C.goldBright : u > 0.15 ? C.gold : C.goldDeep) : C.inkFaint} stroke={C.bg1} strokeWidth={2} />
			);
		})}
	</g>
);

// ---- layout --------------------------------------------------------------------------------------
const LX = 170,
	LW = 500,
	TOP = 270,
	RX = 730,
	RW = 1020,
	CW = (RW - 2 * 30) / 3;

/** a ring of k accounts as a small polygon of arrows */
const RingGlyph: React.FC<{ cx: number; cy: number; k: number; color: string; on: number; id: string }> = ({ cx, cy, k, color, on, id }) => {
	const R = k === 2 ? 22 : 30;
	const pts = Array.from({ length: k }, (_, i) => {
		const th = -Math.PI / 2 + (2 * Math.PI * i) / k;
		return [cx + R * Math.cos(th), cy + R * Math.sin(th)] as [number, number];
	});
	return (
		<g opacity={on}>
			<defs>
				<Arrowhead id={id} color={color} size={8} />
			</defs>
			{pts.map((A, i) => {
				const B = pts[(i + 1) % k];
				// bend each arc outwards so a round trip shows two arcs
				const mx = (A[0] + B[0]) / 2,
					my = (A[1] + B[1]) / 2;
				const nx = mx - cx,
					ny = my - cy;
				const h = Math.hypot(nx, ny) || 1;
				const bend = k === 2 ? 16 : 7;
				const c = k === 2 ? [mx + (i === 0 ? bend : -bend), my] : [mx + (nx / h) * bend, my + (ny / h) * bend];
				const len = Math.hypot(B[0] - c[0], B[1] - c[1]);
				const end = [B[0] - ((B[0] - c[0]) / len) * 6, B[1] - ((B[1] - c[1]) / len) * 6];
				return <path key={i} d={`M ${A[0]} ${A[1]} Q ${c[0]} ${c[1]} ${end[0]} ${end[1]}`} fill="none" stroke={color} strokeWidth={1.8} markerEnd={`url(#${id})`} />;
			})}
			{pts.map(([px, py], i) => (
				<circle key={i} cx={px} cy={py} r={4.2} fill={color} />
			))}
		</g>
	);
};

const CARDS = [
	{ n: 'i', h: 'Strongly connected components', s: 'Are payer and payee on a common directed cycle, of any length?', at: T.scc, cite: '' },
	{ n: 'ii', h: 'The shortest way back', s: 'How many steps the money needs to return to the payer.', at: T.wayBack, cite: '' },
	{ n: 'iii', h: 'The Hodge decomposition', s: 'The flow, split into a part that runs downhill and a part that goes round.', at: T.hodge, cite: `${REF.jiang2011} · ${REF.lim2020}` }
];

export const Features: React.FC<{ t: number }> = ({ t }) => {
	const a = T.chance - 0.4;
	const left = prog(t, T.exact - 0.5, T.exact + 0.5, easeOut);
	const upTo = prog(t, T.exactFive - 0.4, T.exactFive + 0.4);
	const right = prog(t, T.lengthFree - 0.4, T.lengthFree + 0.5, easeOut);
	const flow = prog(t, T.hodge + 0.6, T.hodge + 1.5, easeOut);
	const down = prog(t, T.downhill - 0.4, T.downhill + 0.5, easeOut);
	const round = prog(t, T.goesRound - 0.4, T.goesRound + 0.5, easeOut);
	const HY = 610;
	const panelX = (i: number) => RX + 40 + i * 350;
	return (
		<Scene t={t} a={a} b={T.control - 0.1} eyebrow="We give topology every chance">
			{/* exact cycle counts */}
			<div style={{ position: 'absolute', left: LX, top: TOP, width: LW, height: 600, ...panelStyle, opacity: left, transform: `translateY(${(1 - left) * 14}px)` }}>
				<div style={{ position: 'absolute', left: 40, top: 34, right: 36 }}>
					<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>Exact cycle counts</div>
					<div style={{ fontFamily: F.ui, fontSize: 16, color: C.inkDim, marginTop: 10, lineHeight: 1.45 }}>the features of the strongest non-neural baseline</div>
					<Cite size={14} style={{ marginTop: 10 }}>
						{REF.blanusa2024}
					</Cite>
				</div>
				<div style={{ position: 'absolute', left: 40, top: 470, right: 36, fontFamily: F.ui, fontSize: 18, color: upTo > 0.5 ? C.amber : C.inkDim }}>
					Every directed cycle through a transfer, of two to five steps. A ring of six is invisible to them.
				</div>
			</div>
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				{[2, 3, 4, 5, 6].map((k, i) => {
					const cx = LX + 70 + i * 90,
						cy = TOP + 300;
					const lit = k <= 5;
					return (
						<g key={k}>
							<RingGlyph cx={cx} cy={cy} k={k} color={lit ? C.amber : C.inkGhost} on={left * (lit ? 0.55 + 0.45 * upTo : 0.4 + 0.6 * upTo)} id={`exact${k}`} />
							<text x={cx} y={cy + 66} fill={lit ? C.inkDim : C.inkFaint} fontFamily={F.ui} fontSize={15} textAnchor="middle" opacity={left}>
								{k}
							</text>
							{!lit && (
								<g opacity={upTo} stroke={C.rose} strokeWidth={2.4} strokeLinecap="round">
									<line x1={cx - 12} y1={cy - 12} x2={cx + 12} y2={cy + 12} />
									<line x1={cx + 12} y1={cy - 12} x2={cx - 12} y2={cy + 12} />
								</g>
							)}
						</g>
					);
				})}
				<text x={LX + 40} y={TOP + 412} fill={C.inkFaint} fontFamily={F.ui} fontSize={14} opacity={left}>
					steps in the ring
				</text>
			</svg>

			{/* no cap on length */}
			<div style={{ position: 'absolute', left: RX, top: TOP - 6, ...enter(t, T.lengthFree - 0.4, 0.7, 10, 4) }}>
				<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 40, color: C.inkBright }}>No cap on a ring’s length</div>
			</div>
			{CARDS.map((c, i) => {
				const on = prog(t, c.at - 0.5, c.at + 0.4, easeOut) * right;
				const dim = i < 2 ? 1 - 0.45 * flow : 1;
				return (
					<div
						key={c.n}
						style={{
							position: 'absolute',
							left: RX + i * (CW + 30),
							top: TOP + 74,
							width: CW,
							height: 196,
							...panelStyle,
							opacity: on * dim,
							transform: `translateY(${(1 - on) * 12}px)`
						}}
					>
						<div style={{ position: 'absolute', left: 26, top: 22, right: 22 }}>
							<div style={{ fontFamily: F.ui, fontSize: 13, letterSpacing: '0.16em', color: C.gold }}>{c.n.toUpperCase()}</div>
							<div style={{ fontFamily: F.elegant, fontWeight: 600, fontSize: 28, color: C.inkBright, marginTop: 6, lineHeight: 1.1 }}>{c.h}</div>
							<div style={{ fontFamily: F.ui, fontSize: 15, color: C.inkDim, marginTop: 8, lineHeight: 1.45 }}>{c.s}</div>
						</div>
						{c.cite && (
							<Cite size={13} style={{ position: 'absolute', left: 26, bottom: 16 }}>
								{c.cite}
							</Cite>
						)}
					</div>
				);
			})}

			{/* the decomposition of a toy flow */}
			<svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
				<MiniFlow x={panelX(0)} y={HY} vals={EDGES.map((e) => e[2])} color={C.inkDim} on={flow} id="hFlow" />
				<MiniFlow x={panelX(1)} y={HY} vals={H.grad} color={C.gold} on={down} id="hDown" potential />
				<MiniFlow x={panelX(2)} y={HY} vals={H.round} color={C.violet} on={round} id="hRound" />
				<text x={panelX(1) - 38} y={HY + 112} fill={C.inkDim} fontFamily={F.elegant} fontSize={52} textAnchor="middle" opacity={down}>
					=
				</text>
				<text x={panelX(2) - 38} y={HY + 112} fill={C.inkDim} fontFamily={F.elegant} fontSize={52} textAnchor="middle" opacity={round}>
					+
				</text>
				{[
					[0, 'the flow of money', C.inkDim, flow],
					[1, 'runs downhill', C.gold, down],
					[2, 'goes round', C.violet, round]
				].map(([i, l, col, o]) => (
					<text key={l as string} x={panelX(i as number) + 148} y={HY + 238} fill={col as string} fontFamily={F.ui} fontSize={18} textAnchor="middle" opacity={o as number}>
						{l as string}
					</text>
				))}
				<g opacity={down} fontFamily={F.ui} fontSize={13} fill={C.inkFaint}>
					<text x={panelX(1) + NODES[0][0]} y={HY + NODES[0][1] + 30} textAnchor="middle">
						high
					</text>
					<text x={panelX(1) + NODES[3][0]} y={HY + NODES[3][1] + 30} textAnchor="middle">
						low
					</text>
				</g>
			</svg>
		</Scene>
	);
};
