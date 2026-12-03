/**
 * A toy economy for the Study 5 playground: one window of ordinary payments (wages, purchases,
 * supplier bills, transfers between friends, some of them paid back), laid out once, into which
 * a laundering ring is planted among ordinary accounts the way `aml_verify.py` plants its
 * positive controls: one transfer per hop, the amount shaved by 1% at each hop. Optional
 * pass-through accounts split every hop u → v into u → m → v with the same amount, as the
 * paper's stress test does; and the ring can be left open, as when its last transfer falls
 * outside the window.
 */
import {
	forceCollide,
	forceLink,
	forceManyBody,
	forceSimulation,
	forceX,
	forceY,
	type SimulationNodeDatum
} from 'd3-force';
import { features, quantile, type FlowEdge, type TransferFeatures } from './flow';

export type Kind = 'employer' | 'shop' | 'supplier' | 'person' | 'mule';
export type TKind = 'wage' | 'purchase' | 'supply' | 'friend' | 'payback' | 'ring';

export interface Account {
	kind: Kind;
	x: number;
	y: number;
}
export interface Transfer {
	s: number;
	d: number;
	amt: number;
	kind: TKind;
}
export interface Economy {
	seed: number;
	accounts: Account[];
	transfers: Transfer[];
	/** ring centres: for each, 12 persons near it, in angular order around it */
	tours: number[][];
	centres: [number, number][];
	width: number;
	height: number;
}

export const TOUR = 12;
const FRIENDS = 28;
const PAYBACK = 0.15;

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

/** Build the ordinary payments of one window and lay the accounts out in a width × height box. */
export function makeEconomy(seed: number, width = 640, height = 440, nTours = 8): Economy {
	const R = rng(seed);
	const pick = <T>(a: readonly T[]) => a[Math.floor(R() * a.length)];
	const logn = (mu: number, sd: number) => {
		const u = Math.max(R(), 1e-12),
			v = R();
		return Math.exp(mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v));
	};
	const accounts: Account[] = [];
	const add = (kind: Kind, k: number) =>
		Array.from({ length: k }, () => accounts.push({ kind, x: 0, y: 0 }) - 1);
	const employers = add('employer', 5);
	const shops = add('shop', 12);
	const suppliers = add('supplier', 3);
	const persons = add('person', 52);
	const T: Transfer[] = [];
	// people live in neighbourhoods: each works for the neighbourhood's employer and shops
	// mostly nearby; shops pay their suppliers. Wages, purchases and bills all run one way.
	const home = new Map<number, number>();
	persons.forEach((p, i) => home.set(p, i % employers.length));
	const shopsOf = (h: number) => shops.filter((_, j) => j % employers.length === h);
	for (const p of persons) {
		const h = home.get(p)!;
		const own = shopsOf(h);
		T.push({ s: employers[h], d: p, amt: logn(7.6, 0.35), kind: 'wage' });
		const k = 1 + Math.floor(R() * 2);
		for (let j = 0; j < k; j++) {
			const sh = R() < 0.8 && own.length ? pick(own) : pick(shops);
			T.push({ s: p, d: sh, amt: logn(3.8, 0.8), kind: 'purchase' });
		}
	}
	for (const sh of shops) {
		const k = 1 + Math.floor(R() * 2);
		for (let j = 0; j < k; j++)
			T.push({ s: sh, d: pick(suppliers), amt: logn(7, 0.5), kind: 'supply' });
	}
	// friends pay each other, mostly within a neighbourhood; some are paid back in the window,
	// the ordinary round trips that every cycle detector also sees
	for (let j = 0; j < FRIENDS; j++) {
		const a = pick(persons);
		const near = persons.filter((q) => q !== a && (home.get(q) === home.get(a) || R() < 0.06));
		const b = pick(near.length ? near : persons.filter((q) => q !== a));
		const amt = logn(4.2, 0.7);
		T.push({ s: a, d: b, amt, kind: 'friend' });
		if (R() < PAYBACK) T.push({ s: b, d: a, amt: amt * (0.6 + 0.4 * R()), kind: 'payback' });
	}

	// layout: once per economy, from the ordinary payments (d3-force with a seeded random source,
	// so the same seed always gives the same picture), then fitted to the box
	type N = SimulationNodeDatum & { i: number };
	const nodes: N[] = accounts.map((_, i) => ({ i }));
	const links = T.map((t) => ({ source: t.s, target: t.d, kind: t.kind }));
	const aspect = width / height;
	const sim = forceSimulation(nodes)
		.randomSource(rng(seed * 7919 + 1))
		.force(
			'link',
			forceLink<N, (typeof links)[number]>(links)
				.distance((l) => (l.kind === 'wage' ? 26 : l.kind === 'supply' ? 40 : 34))
				.strength(0.5)
		)
		.force('charge', forceManyBody<N>().strength(-46).distanceMax(170))
		.force('collide', forceCollide<N>(7))
		.force('x', forceX<N>(0).strength(0.05 / Math.sqrt(aspect)))
		.force('y', forceY<N>(0).strength(0.05 * Math.sqrt(aspect)))
		.stop();
	sim.tick(300);
	let x0 = Infinity,
		x1 = -Infinity,
		y0 = Infinity,
		y1 = -Infinity;
	for (const n of nodes) {
		x0 = Math.min(x0, n.x!);
		x1 = Math.max(x1, n.x!);
		y0 = Math.min(y0, n.y!);
		y1 = Math.max(y1, n.y!);
	}
	const pad = 22;
	const kx = (width - 2 * pad) / Math.max(x1 - x0, 1),
		ky = (height - 2 * pad) / Math.max(y1 - y0, 1);
	const kk = Math.min(kx, ky);
	// fill the box, stretching one axis by at most a quarter
	const fx = Math.min(kx, kk * 1.25),
		fy = Math.min(ky, kk * 1.25);
	const ox = (width - (x1 - x0) * fx) / 2,
		oy = (height - (y1 - y0) * fy) / 2;
	accounts.forEach((a, i) => {
		a.x = ox + (nodes[i].x! - x0) * fx;
		a.y = oy + (nodes[i].y! - y0) * fy;
	});

	// ring centres: persons spread over the drawing, each with 12 persons near it. As in the
	// paper's positive control, members are ordinary accounts that do not already know each
	// other: no two are within three friendly transfers, so the ring makes its own cycles.
	const friends: number[][] = accounts.map(() => []);
	for (const t of T)
		if (t.kind === 'friend' || t.kind === 'payback') {
			friends[t.s].push(t.d);
			friends[t.d].push(t.s);
		}
	const close = (a: number) => {
		const seen = new Set([a]);
		let fr = [a];
		for (let d = 0; d < 3; d++) {
			const nx: number[] = [];
			for (const x of fr)
				for (const y of friends[x])
					if (!seen.has(y)) {
						seen.add(y);
						nx.push(y);
					}
			fr = nx;
		}
		return seen;
	};
	const near3 = persons.map(close);
	const dist = (a: number, x: number, y: number) =>
		Math.hypot(accounts[a].x - x, accounts[a].y - y);
	const tours: number[][] = [];
	const centres: [number, number][] = [];
	const byCentrality = [...persons].sort(
		(a, b) => dist(a, width / 2, height / 2) - dist(b, width / 2, height / 2)
	);
	for (const c of byCentrality) {
		if (tours.length >= nTours) break;
		const C = accounts[c];
		if (centres.some(([x, y]) => Math.hypot(C.x - x, C.y - y) < 70)) continue;
		const tour: number[] = [];
		for (const p of [...persons].sort((a, b) => dist(a, C.x, C.y) - dist(b, C.x, C.y))) {
			if (tour.length === TOUR) break;
			const np = near3[p - persons[0]];
			if (tour.every((q) => !np.has(q))) tour.push(p);
		}
		if (tour.length < TOUR) continue;
		const mx = tour.reduce((s, p) => s + accounts[p].x, 0) / TOUR;
		const my = tour.reduce((s, p) => s + accounts[p].y, 0) / TOUR;
		tour.sort(
			(a, b) =>
				Math.atan2(accounts[a].y - my, accounts[a].x - mx) -
				Math.atan2(accounts[b].y - my, accounts[b].x - mx)
		);
		tours.push(tour);
		centres.push([mx, my]);
	}
	return { seed, accounts, transfers: T, tours, centres, width, height };
}

export interface RingSpec {
	/** number of accounts in the ring (2..12) */
	length: number;
	/** pass-through accounts inserted in every hop (0, 1 or 2) */
	mules: number;
	/** whether the last hop falls inside the window */
	closed: boolean;
	/** which ring centre of the economy to use */
	at?: number;
	/** amount entering the ring */
	amount?: number;
}

export interface Scene {
	accounts: Account[];
	transfers: Transfer[];
	/** per transfer: part of the ring (including the legs through pass-through accounts) */
	ring: Uint8Array;
	/** ring members in order (ordinary accounts) and the pass-through accounts */
	members: number[];
	mules: number[];
	/** centre of the ring, for drawing its arcs */
	centre: [number, number];
	F: TransferFeatures;
	/** flags per detector and transfer */
	flags: { exact: Uint8Array; scc: Uint8Array; hodge: Uint8Array };
	/** 5th percentile of the gradient share over ordinary transfers */
	q05: number;
}

export type Detector = keyof Scene['flags'];

/** Members of a ring of length L on a tour: spread evenly round it. */
export function ringMembers(tour: readonly number[], L: number): number[] {
	const k = tour.length;
	const out: number[] = [];
	for (let i = 0; i < L; i++) out.push(tour[Math.floor((i * k) / L)]);
	return out;
}

/** Plant a ring in the economy and compute every feature the playground shows. */
export function plant(eco: Economy, spec: RingSpec): Scene {
	const at = Math.min(spec.at ?? 0, eco.tours.length - 1);
	const members = ringMembers(eco.tours[at], Math.max(2, Math.min(TOUR, spec.length)));
	const [cx, cy] = eco.centres[at];
	const accounts = eco.accounts.slice();
	const transfers = eco.transfers.slice();
	const ring: number[] = [];
	const mules: number[] = [];
	const amt0 = spec.amount ?? 9000;
	const L = members.length;
	const hops = spec.closed ? L : L - 1;
	for (let i = 0; i < hops; i++) {
		const a = members[i],
			b = members[(i + 1) % L];
		const amt = amt0 * 0.99 ** i;
		// pass-through accounts sit along the hop, pushed out from the ring's centre
		const chain = [a];
		for (let j = 1; j <= spec.mules; j++) {
			const f = j / (spec.mules + 1);
			const A = accounts[a],
				B = accounts[b];
			let x = A.x + (B.x - A.x) * f,
				y = A.y + (B.y - A.y) * f;
			const dx = x - cx,
				dy = y - cy,
				h = Math.hypot(dx, dy) || 1;
			const push = 14 + 0.12 * h;
			x += (dx / h) * push;
			y += (dy / h) * push;
			const m = accounts.push({ kind: 'mule', x, y }) - 1;
			mules.push(m);
			chain.push(m);
		}
		chain.push(b);
		for (let j = 0; j + 1 < chain.length; j++) {
			ring.push(transfers.length);
			transfers.push({ s: chain[j], d: chain[j + 1], amt, kind: 'ring' });
		}
	}
	const isRing = new Uint8Array(transfers.length);
	for (const i of ring) isRing[i] = 1;
	const edges: FlowEdge[] = transfers.map((t) => ({ s: t.s, d: t.d, w: Math.log1p(t.amt) }));
	const F = features(accounts.length, edges);
	const ordinaryGrad: number[] = [];
	for (let i = 0; i < transfers.length; i++) if (!isRing[i]) ordinaryGrad.push(F.hodge.grad[i]);
	const q05 = quantile(ordinaryGrad, 0.05);
	const E = transfers.length;
	const flags = {
		exact: new Uint8Array(E),
		scc: new Uint8Array(E),
		hodge: new Uint8Array(E)
	};
	for (let i = 0; i < E; i++) {
		flags.exact[i] = F.cyc[i] > 0 ? 1 : 0;
		flags.scc[i] = F.sccSame[i];
		flags.hodge[i] = F.hodge.grad[i] < q05 ? 1 : 0;
	}
	return { accounts, transfers, ring: isRing, members, mules, centre: [cx, cy], F, flags, q05 };
}

export interface Rates {
	/** share of ring transfers each detector flags */
	ring: Record<Detector, number>;
	/** share of ordinary transfers each detector flags (false alarms) */
	ordinary: Record<Detector, number>;
	nRing: number;
	nOrdinary: number;
}

export function rates(sc: Scene): Rates {
	const det: Detector[] = ['exact', 'scc', 'hodge'];
	const ring = { exact: 0, scc: 0, hodge: 0 },
		ordinary = { exact: 0, scc: 0, hodge: 0 };
	let nR = 0,
		nO = 0;
	for (let i = 0; i < sc.transfers.length; i++) {
		const r = sc.ring[i] === 1;
		if (r) nR++;
		else nO++;
		for (const d of det) if (sc.flags[d][i]) (r ? ring : ordinary)[d]++;
	}
	for (const d of det) {
		ring[d] = nR ? ring[d] / nR : 0;
		ordinary[d] = nO ? ordinary[d] / nO : 0;
	}
	return { ring, ordinary, nRing: nR, nOrdinary: nO };
}

export interface SweepRow {
	L: number;
	exact: number;
	scc: number;
	hodge: number;
}

/** Share of ring transfers each detector flags for rings of L accounts, averaged over centres. */
export function sweepOne(eco: Economy, L: number, mules: number, closed: boolean): SweepRow {
	const acc = { L, exact: 0, scc: 0, hodge: 0 };
	const k = eco.tours.length;
	for (let at = 0; at < k; at++) {
		const r = rates(plant(eco, { length: L, mules, closed, at })).ring;
		acc.exact += r.exact / k;
		acc.scc += r.scc / k;
		acc.hodge += r.hodge / k;
	}
	return acc;
}

export const LENGTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] as const;

export function sweep(eco: Economy, mules: number, closed: boolean): SweepRow[] {
	return LENGTHS.map((L) => sweepOne(eco, L, mules, closed));
}
