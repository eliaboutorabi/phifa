/**
 * Off-main-thread work for the Ball Mapper pages: the graph itself (for a cloud sent once) and
 * its force layout. Each request carries an id that the reply echoes, so the page can drop
 * replies that a newer request has made stale.
 */
import { ballMapperGrid } from './tda/ballmapper';
import { layoutGraph, pca2 } from './graphLayout';

export type GraphRequest =
	| { kind: 'cloud'; points: number[][] }
	| { kind: 'bm'; id: number; eps: number; order: number[] | null }
	| {
			kind: 'layout';
			id: number;
			r: number[];
			links: [number, number][];
			coords: number[][] | null;
			width: number;
			height: number;
			seed: number;
			ticks?: number;
	  };

export type GraphReply =
	| {
			kind: 'bm';
			id: number;
			ms: number;
			centres: number[];
			members: number[][];
			links: { source: number; target: number; w: number }[];
	  }
	| { kind: 'layout'; id: number; ms: number; x: Float64Array; y: Float64Array; r: Float64Array };

let cloud: number[][] = [];

self.onmessage = (e: MessageEvent<GraphRequest>) => {
	const m = e.data;
	if (m.kind === 'cloud') {
		cloud = m.points;
		return;
	}
	const t0 = performance.now();
	if (m.kind === 'bm') {
		const g = ballMapperGrid(cloud, m.eps, m.order ?? undefined);
		const reply: GraphReply = {
			kind: 'bm',
			id: m.id,
			ms: performance.now() - t0,
			centres: g.nodes.map((n) => n.centre),
			members: g.nodes.map((n) => n.members),
			links: g.links
		};
		(self as unknown as Worker).postMessage(reply);
		return;
	}
	const init = m.coords && m.coords.length === m.r.length ? pca2(m.coords) : null;
	const L = layoutGraph({
		r: m.r,
		links: m.links,
		width: m.width,
		height: m.height,
		init,
		seed: m.seed,
		ticks: m.ticks
	});
	const reply: GraphReply = { kind: 'layout', id: m.id, ms: performance.now() - t0, ...L };
	(self as unknown as Worker).postMessage(reply, [L.x.buffer, L.y.buffer, L.r.buffer]);
};
