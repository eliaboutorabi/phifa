/**
 * The page side of graph.worker.ts. Requests on one channel (one per chart) are coalesced:
 * while one is being computed, newer ones replace each other in a one-slot queue, so dragging a
 * slider never builds a backlog; every reply that arrives is delivered (the newest last).
 * Without worker support the work runs on the main thread.
 */
import type { GraphReply, GraphRequest } from './graph.worker';
import { ballMapperGrid } from './tda/ballmapper';
import { layoutGraph, pca2 } from './graphLayout';

type Kind = 'bm' | 'layout';
type Req<K extends Kind> = Omit<Extract<GraphRequest, { kind: K }>, 'id' | 'kind'>;
type Rep<K extends Kind> = Extract<GraphReply, { kind: K }>;

export class GraphClient {
	private worker: Worker | null = null;
	private seq = 0;
	private busy = new Set<string>();
	private queued = new Map<string, { req: GraphRequest; cb: (r: GraphReply) => void }>();
	private waiting = new Map<number, { channel: string; cb: (r: GraphReply) => void }>();
	private cloud: number[][] = [];

	constructor() {
		try {
			this.worker = new Worker(new URL('./graph.worker.ts', import.meta.url), { type: 'module' });
			this.worker.onmessage = (e: MessageEvent<GraphReply>) => this.done(e.data);
			this.worker.onerror = () => {
				this.worker?.terminate();
				this.worker = null;
			};
		} catch {
			this.worker = null;
		}
	}

	setCloud(points: number[][]) {
		this.cloud = points;
		this.worker?.postMessage({ kind: 'cloud', points } satisfies GraphRequest);
	}

	bm(channel: string, req: Req<'bm'>, cb: (r: Rep<'bm'>) => void) {
		this.request(channel, { ...req, kind: 'bm', id: 0 }, cb as (r: GraphReply) => void);
	}

	layout(channel: string, req: Req<'layout'>, cb: (r: Rep<'layout'>) => void) {
		this.request(channel, { ...req, kind: 'layout', id: 0 }, cb as (r: GraphReply) => void);
	}

	destroy() {
		this.worker?.terminate();
		this.worker = null;
		this.waiting.clear();
	}

	private request(channel: string, req: GraphRequest, cb: (r: GraphReply) => void) {
		if (this.busy.has(channel)) {
			this.queued.set(channel, { req, cb });
			return;
		}
		this.send(channel, req, cb);
	}

	private send(channel: string, req: GraphRequest, cb: (r: GraphReply) => void) {
		const id = ++this.seq;
		const msg = { ...req, id } as GraphRequest;
		this.busy.add(channel);
		this.waiting.set(id, { channel, cb });
		if (this.worker) this.worker.postMessage(msg);
		else
			// no worker: compute now, but after the current event so the slider still moves
			setTimeout(() => this.done(this.compute(msg)), 0);
	}

	private done(rep: GraphReply) {
		const w = this.waiting.get(rep.id);
		if (!w) return;
		this.waiting.delete(rep.id);
		this.busy.delete(w.channel);
		w.cb(rep);
		const next = this.queued.get(w.channel);
		if (next) {
			this.queued.delete(w.channel);
			this.send(w.channel, next.req, next.cb);
		}
	}

	private compute(m: GraphRequest): GraphReply {
		const t0 = performance.now();
		if (m.kind === 'bm') {
			const g = ballMapperGrid(this.cloud, m.eps, m.order ?? undefined);
			return {
				kind: 'bm',
				id: m.id,
				ms: performance.now() - t0,
				centres: g.nodes.map((n) => n.centre),
				members: g.nodes.map((n) => n.members),
				links: g.links
			};
		}
		if (m.kind === 'cloud') throw new Error('unreachable');
		const init = m.coords && m.coords.length === m.r.length ? pca2(m.coords) : null;
		const L = layoutGraph({ ...m, init });
		return { kind: 'layout', id: m.id, ms: performance.now() - t0, ...L };
	}
}

let shared: GraphClient | null = null;
/** One worker for the whole site, created on first use (in the browser only). */
export function graphClient(): GraphClient {
	shared ??= new GraphClient();
	return shared;
}
