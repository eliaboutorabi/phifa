/**
 * Prepare the data the video's compositions draw, from the site's engine and the committed
 * results, so that every figure in the video is computed, not drawn by hand.
 *
 *   npx tsx scripts/prepare.ts          (from video/)
 *
 * Writes src/data/intro.json. Sources:
 *   - the two-loop cloud of the landing page (src/lib/clouds.ts) and its Vietoris–Rips persistence
 *     from the site's engine (src/lib/tda);
 *   - S&P 500 and the landscape norm from static/data/markets.json (Study 1's site data);
 *   - a Ball Mapper graph of the Taiwanese firms from static/data/bankruptcy.json, built with the
 *     engine and laid out with a seeded d3-force simulation;
 *   - the Study 5 playground's toy economy with a planted ring (src/lib/aml/world.ts);
 *   - Study 5's headline gains from results/aml.json, exactly as the landing page reads them.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
	forceX,
	forceY,
	type SimulationNodeDatum
} from 'd3-force';
import { rips, ballMapper } from '../../src/lib/tda/index.ts';
import { twoLoops } from '../../src/lib/clouds.ts';
import { makeEconomy, plant } from '../../src/lib/aml/world.ts';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../..');
const json = (p: string) => JSON.parse(readFileSync(resolve(repo, p), 'utf8'));
const r4 = (v: number) => Math.round(v * 1e4) / 1e4;

function rng(seed: number) {
	let a = seed >>> 0 || 1;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

// 1. the cloud and its persistence ------------------------------------------------------------
const cloud = twoLoops(5);
const dg = rips(cloud, Infinity, 1);
const pairs = (ps: { birth: number; death: number }[]) =>
	ps.map((p) => [r4(p.birth), Number.isFinite(p.death) ? r4(p.death) : null]);

// 2. markets --------------------------------------------------------------------------------
const M = json('static/data/markets.json');
const from = '1996-01-01',
	to = '2010-06-30';
const spx: [string, number][] = [];
for (let i = 0; i < M.dates.length; i += 3)
	if (M.dates[i] >= from && M.dates[i] <= to) spx.push([M.dates[i], M.spx[i]]);
const S = M.series;
// the norm, its trailing 60-day mean (past windows only) and the Gaussian-twin 5–95% band
const SMOOTH = 60;
const norm: [string, number, number, number, number][] = [];
for (let i = 0; i < S.date.length; i += 3)
	if (S.date[i] >= from && S.date[i] <= to) {
		let m = 0;
		for (let k = i - SMOOTH + 1; k <= i; k++) m += S.L1[k];
		norm.push([S.date[i], S.L1[i], m / SMOOTH, S.gauss_q05[i], S.gauss_q95[i]]);
	}
const events = {
	'Dot-com peak': M.events['Dot-com peak (GK)'],
	Lehman: M.events['Lehman (GK)']
};

// 3. Ball Mapper of corporate failure -----------------------------------------------------------
const B = json('static/data/bankruptcy.json');
const eps = 0.26;
const bm = ballMapper(B.points, eps);
const bmNodes = bm.nodes.map((n) => {
	const k = n.members.reduce((s: number, m: number) => s + B.bankrupt[m], 0);
	return { size: n.members.length, failed: k, rate: k / n.members.length };
});
// keep the largest connected component (a few isolated balls would set the scale)
const adj = bmNodes.map(() => [] as number[]);
for (const l of bm.links) {
	adj[l.source].push(l.target);
	adj[l.target].push(l.source);
}
const comp = new Int32Array(bmNodes.length).fill(-1);
let best = 0,
	bestSize = 0;
for (let s0 = 0, c = 0; s0 < bmNodes.length; s0++) {
	if (comp[s0] >= 0) continue;
	const stack = [s0];
	comp[s0] = c;
	let n = 0;
	while (stack.length) {
		const v = stack.pop()!;
		n++;
		for (const w of adj[v]) if (comp[w] < 0) (comp[w] = c), stack.push(w);
	}
	if (n > bestSize) (bestSize = n), (best = c);
	c++;
}
const keep = bmNodes.map((_, i) => i).filter((i) => comp[i] === best);
const newId = new Map(keep.map((i, k) => [i, k]));
type BN = SimulationNodeDatum & { i: number };
const bnodes: BN[] = keep.map((i) => ({ i }));
const bpairs = bm.links
	.filter((l) => newId.has(l.source) && newId.has(l.target))
	.map((l) => [newId.get(l.source)!, newId.get(l.target)!] as [number, number]);
const blinks = bpairs.map(([a, b]) => ({ source: a, target: b }));
forceSimulation(bnodes)
	.randomSource(rng(11))
	.force(
		'link',
		forceLink<BN, (typeof blinks)[number]>(blinks)
			.distance(30)
			.strength(0.12)
	)
	.force('charge', forceManyBody().strength(-70).distanceMax(400))
	.force('x', forceX(0).strength(0.03))
	.force('y', forceY(0).strength(0.07))
	.force(
		'collide',
		forceCollide<BN>((d) => 3 + Math.sqrt(bmNodes[d.i].size) * 0.6)
	)
	.stop()
	.tick(900);
const fit = (xs: number[], ys: number[]) => {
	const x0 = Math.min(...xs),
		x1 = Math.max(...xs),
		y0 = Math.min(...ys),
		y1 = Math.max(...ys);
	const s = 2 / Math.max(x1 - x0, y1 - y0);
	const cx = (x0 + x1) / 2,
		cy = (y0 + y1) / 2;
	return (x: number, y: number) => [r4((x - cx) * s), r4((y - cy) * s)];
};
const q = (v: number[], p: number) => v.slice().sort((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const fitQ = (xs: number[], ys: number[], p = 0.01) => {
	const x0 = q(xs, p),
		x1 = q(xs, 1 - p),
		y0 = q(ys, p),
		y1 = q(ys, 1 - p);
	const s = 2 / Math.max(x1 - x0, y1 - y0);
	const cx = (x0 + x1) / 2,
		cy = (y0 + y1) / 2;
	return (x: number, y: number) => [r4((x - cx) * s), r4((y - cy) * s)];
};
const fb = fitQ(
	bnodes.map((n) => n.x!),
	bnodes.map((n) => n.y!)
);
const ballmapper = {
	eps,
	firms: B.points.length,
	failed: B.bankrupt.reduce((a: number, b: number) => a + b, 0),
	component: keep.length,
	nodes: bnodes.map((n) => ({ xy: fb(n.x!, n.y!), ...bmNodes[n.i], rate: r4(bmNodes[n.i].rate) })),
	links: bpairs
};

// 4. a payment window with a planted ring (the Study 5 playground's toy economy) ---------------
const eco = makeEconomy(8, 680, 430);
const sc = plant(eco, { length: 5, mules: 0, closed: true });
const fp = fit(
	sc.accounts.map((a) => a.x),
	sc.accounts.map((a) => a.y)
);
const payments = {
	accounts: sc.accounts.map((a) => ({ kind: a.kind, xy: fp(a.x, a.y) })),
	transfers: sc.transfers.map((t, i) => ({ s: t.s, d: t.d, amt: Math.round(t.amt), ring: sc.ring[i] })),
	members: sc.members,
	centre: fp(sc.centre[0], sc.centre[1])
};

// 5. Study 5 headline numbers, as the landing page reads them ----------------------------------
const A = json('results/aml.json').datasets;
const g = (e: { d_ap: number; d_ap_ci: number[] }) => ({ d: e.d_ap, lo: e.d_ap_ci[0], hi: e.d_ap_ci[1] });
const study5 = {
	transfers: A.transxion.data.transactions + A.amlworld.data.transactions,
	cyclicAml: g(A.amlworld.ens.strata.cyclic.pairs['+FLOW -> +TOPO']),
	cyclicTx: g(A.transxion.ens.strata.cyclic.pairs['+FLOW -> +TOPO']),
	allAml: g(A.amlworld.ens.pairs['+FLOW -> +TOPO']),
	allTx: g(A.transxion.ens.pairs['+FLOW -> +TOPO'])
};

// 6. the five studies' sample sizes, for the study cards ---------------------------------------
const cards = {
	marketUniverses: Object.keys(json('results/markets_panel.json').universes).length,
	firms: B.points.length,
	ellipticLabelled: json('results/elliptic.json').n_labelled,
	amlTransfers: study5.transfers
};

const out = {
	cards,
	cloud: {
		points: cloud.map(([x, y]) => [r4(x), r4(y)]),
		h0: pairs(dg.h0),
		h1: pairs(dg.h1)
	},
	markets: { window: M.window, smooth: SMOOTH, spx, norm, events },
	ballmapper,
	payments,
	study5
};
mkdirSync(resolve(here, '../src/data'), { recursive: true });
writeFileSync(resolve(here, '../src/data/intro.json'), JSON.stringify(out));
console.log(
	`cloud ${cloud.length} pts, H1 ${dg.h1.length}; spx ${spx.length}, norm ${norm.length}; ` +
		`ball mapper eps ${eps}: ${ballmapper.nodes.length} of ${bmNodes.length} nodes, ${ballmapper.links.length} links; ` +
		`payments ${payments.accounts.length} accounts, ${payments.transfers.length} transfers; ` +
		`study5 cyclic AMLworld ${study5.cyclicAml.d.toFixed(3)}`
);
