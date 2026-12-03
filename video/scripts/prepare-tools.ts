/**
 * Data for clip 2, "The tools": every figure computed by the site's engine or read from results/.
 *
 *   npx tsx scripts/prepare-tools.ts          (from video/)
 *
 * Writes src/data/tools.json:
 *   - the landing page's two-loop cloud, its persistence, its H1 landscape, and the same at twice
 *     the spread (Proposition 1: the L1 norm grows by exactly four);
 *   - the Gaussian and Student-t factors φ₅₀(ρ) of Propositions 2–3 (results/gaussian_phi.json);
 *   - a small labelled toy cloud and its Ball Mapper graph (the engine's greedy ε-net);
 *   - a 50-day window of the four US index returns before Lehman (static/data/markets.json) and its
 *     elliptical twin: each whitened day keeps its length and gets a random direction;
 *   - a toy of the linear-score null (labels shuffled within score bins) and of the rewiring null
 *     (receivers shuffled among transfers, so every account keeps its in- and out-degree).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rips, ballMapper, landscapeNorm, landscapeLayers, mean, covariance, cholesky, eigSym } from '../../src/lib/tda/index.ts';
import { twoLoops } from '../../src/lib/clouds.ts';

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
const gauss = (u: () => number) => {
	const a = Math.max(1e-12, u()),
		b = u();
	return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
};

// 1. the cloud, its persistence and landscape, and the cloud at twice the spread ------------------
const cloud = twoLoops(5);
const dg = rips(cloud, Infinity, 1);
const dg2 = rips(
	cloud.map(([x, y]) => [2 * x, 2 * y]),
	Infinity,
	1
);
const pairs = (ps: { birth: number; death: number }[]) =>
	ps.map((p) => [r4(p.birth), Number.isFinite(p.death) ? r4(p.death) : null]);
const grid = Array.from({ length: 401 }, (_, i) => (2.0 * i) / 400);
const layers = landscapeLayers(dg.h1, grid, 2);
const n1 = landscapeNorm(dg.h1, 1),
	n2 = landscapeNorm(dg2.h1, 1);
const sumSq = dg.h1.reduce((s, p) => s + (p.death - p.birth) ** 2, 0);
if (Math.abs(n1 - sumSq / 4) > 1e-9) throw new Error('identity check failed');
const landscape = {
	grid: grid.map(r4),
	layers: layers.map((l) => l.map(r4)),
	norm: r4(n1),
	norm2: r4(n2),
	ratio: r4(n2 / n1),
	h1x2: pairs(dg2.h1)
};

// 2. the factor φ₅₀(ρ) and its Student-t versions --------------------------------------------------
const G = json('results/gaussian_phi.json');
const byRho = (o: Record<string, unknown>) => Object.keys(o).sort((a, b) => Number(a) - Number(b));
const phi = {
	n: G.n,
	m: G.m,
	draws: G.draws,
	gauss: byRho(G.phi).map((k) => {
		const e = G.phi[k];
		return [Number(k), r4(e.mean), r4(e.q05), r4(e.q95)];
	}),
	t: byRho(G.phi_student_t).map((k) => {
		const e = G.phi_student_t[k];
		return [Number(k), r4(e['4.0']), r4(e['6.0']), r4(e.gauss)];
	})
};

// 3. Ball Mapper on a small labelled toy cloud ------------------------------------------------------
// a curved band of "firms"; the outcome grows more likely towards one end
const u3 = rng(23);
const toy: number[][] = [];
const toyY: number[] = [];
for (let i = 0; i < 260; i++) {
	const s = u3();
	const a = Math.PI * (0.1 + 0.8 * s);
	const r = 1 + 0.16 * gauss(u3);
	toy.push([r4(1.25 * r * Math.cos(a)), r4(0.85 * r * Math.sin(a) - 0.35)]);
	const p = 1 / (1 + Math.exp(-(7 * s - 5.2)));
	toyY.push(u3() < p ? 1 : 0);
}
const TOY_EPS = 0.26;
const bmToy = ballMapper(toy, TOY_EPS);
const toyBM = {
	eps: TOY_EPS,
	points: toy,
	y: toyY,
	nodes: bmToy.nodes.map((n) => ({
		c: n.centre,
		size: n.members.length,
		rate: r4(n.members.reduce((s, m) => s + toyY[m], 0) / n.members.length)
	})),
	links: bmToy.links.map((l) => [l.source, l.target])
};

// 4. a return window before Lehman and its elliptical twin --------------------------------------
const M = json('static/data/markets.json');
const end = M.events['Lehman (GK)'] as string;
const iEnd = (M.dates as string[]).findIndex((d) => d >= end);
const W = (M.returns as number[][]).slice(iEnd - M.window + 1, iEnd + 1);
const mu = mean(W);
const S = covariance(W);
const L = cholesky(S);
// solve L z = x − μ (forward substitution)
const solveL = (x: number[]) => {
	const z: number[] = [];
	for (let i = 0; i < x.length; i++) {
		let s = x[i] - mu[i];
		for (let k = 0; k < i; k++) s -= L[i][k] * z[k];
		z.push(s / L[i][i]);
	}
	return z;
};
const mulL = (z: number[]) => z.map((_, i) => z.slice(0, i + 1).reduce((s, v, k) => s + L[i][k] * v, 0));
const u4 = rng(7);
const twin = W.map((x) => {
	const z = solveL(x);
	const R = Math.hypot(...z);
	const d = z.map(() => gauss(u4));
	const nd = Math.hypot(...d);
	return mulL(d.map((v) => (R * v) / nd)).map((v, i) => v + mu[i]);
});
// show both on the window's first two principal axes, in units of the window's daily sd
const { vectors } = eigSym(S);
const ax = [vectors[0], vectors[1]]; // eigSym returns eigenvectors as rows, largest first
const proj = (x: number[]) => ax.map((a) => x.reduce((s, v, i) => s + (v - mu[i]) * a[i], 0));
const sd = Math.sqrt(S.reduce((s, row, i) => s + row[i], 0));
const window = {
	end: M.dates[iEnd],
	start: M.dates[iEnd - M.window + 1],
	tickers: M.tickers,
	real: W.map((x) => proj(x).map((v) => r4(v / sd))),
	twin: twin.map((x) => proj(x).map((v) => r4(v / sd)))
};

// 5. the linear-score null: labels shuffled within bins of the score ----------------------------
const u5 = rng(31);
const NB = 8,
	PER = 14;
const firms = Array.from({ length: NB * PER }, (_, i) => {
	const s = (i + u5()) / (NB * PER);
	return { s: r4(s), bin: Math.floor(i / PER), y: u5() < 0.04 + 0.5 * s ** 2.2 ? 1 : 0, j: u5() };
});
const shuffles = [0, 1, 2].map((k) => {
	const u = rng(100 + k);
	const y = firms.map((f) => f.y);
	for (let b = 0; b < NB; b++) {
		const idx = firms.map((f, i) => (f.bin === b ? i : -1)).filter((i) => i >= 0);
		const vals = idx.map((i) => y[i]);
		for (let i = vals.length - 1; i > 0; i--) {
			const j = Math.floor(u() * (i + 1));
			[vals[i], vals[j]] = [vals[j], vals[i]];
		}
		idx.forEach((i, n) => (y[i] = vals[n]));
	}
	return y;
});
const scoreNull = { bins: NB, firms, shuffles };

// 6. the rewiring null: receivers shuffled among transfers ---------------------------------------
const N6 = 11;
const pos = Array.from({ length: N6 }, (_, i) => {
	const a = (2 * Math.PI * i) / N6 - Math.PI / 2;
	const r = i % 2 ? 0.62 : 1;
	return [r4(r * Math.cos(a)), r4(r * Math.sin(a))];
});
const ring = [0, 3, 6, 8, 10]; // a directed ring of five accounts
const transfers: [number, number][] = ring.map((a, i) => [a, ring[(i + 1) % ring.length]]);
const u6 = rng(17);
while (transfers.length < 17) {
	const s = Math.floor(u6() * N6),
		d = Math.floor(u6() * N6);
	if (s !== d && !transfers.some(([a, b]) => (a === s && b === d) || (a === d && b === s))) transfers.push([s, d]);
}
const inRing = transfers.map((_, i) => i < ring.length);
// shuffle the receivers until no transfer pays itself, no pair repeats and the ring is gone
let rewired: [number, number][] = [];
for (let seed = 1; seed < 500; seed++) {
	const u = rng(seed);
	const recv = transfers.map(([, d]) => d);
	for (let i = recv.length - 1; i > 0; i--) {
		const j = Math.floor(u() * (i + 1));
		[recv[i], recv[j]] = [recv[j], recv[i]];
	}
	const cand = transfers.map(([s], i) => [s, recv[i]] as [number, number]);
	const keys = new Set(cand.map(([s, d]) => `${s}-${d}`));
	const ok = cand.every(([s, d]) => s !== d) && keys.size === cand.length;
	const ringLeft = ring.every((a, i) => keys.has(`${a}-${ring[(i + 1) % ring.length]}`));
	if (ok && !ringLeft) {
		rewired = cand;
		break;
	}
}
const deg = (E: [number, number][]) =>
	Array.from({ length: N6 }, (_, v) => [E.filter(([s]) => s === v).length, E.filter(([, d]) => d === v).length]);
if (JSON.stringify(deg(transfers)) !== JSON.stringify(deg(rewired))) throw new Error('degrees changed');
const rewiring = { pos, ring, transfers, rewired, inRing, degrees: deg(transfers) };

const out = {
	cloud: { points: cloud.map((p) => p.map(r4)), h0: pairs(dg.h0), h1: pairs(dg.h1) },
	landscape,
	phi,
	toyBM,
	window,
	scoreNull,
	rewiring
};
mkdirSync(resolve(here, '../src/data'), { recursive: true });
writeFileSync(resolve(here, '../src/data/tools.json'), JSON.stringify(out));
console.log(
	`tools.json: H1 ${JSON.stringify(out.cloud.h1)}; L1 ${landscape.norm} -> ${landscape.norm2} (x${landscape.ratio});`,
	`toy BM ${toyBM.nodes.length} balls, ${toyBM.links.length} links; window ${window.start}..${window.end};`,
	`score null ${firms.filter((f) => f.y).length} cases; rewired ${rewired.length} transfers`
);
