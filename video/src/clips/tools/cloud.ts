/** The landing page's two-loop cloud and its persistence (scripts/prepare-tools.ts), shared by the scenes of clip 2. */
import data from '../../data/tools.json';

export const P = data.cloud.points as [number, number][];
export const H0 = (data.cloud.h0 as [number, number | null][]).map(([b, d]) => [b, d ?? Infinity] as [number, number]);
export const H1 = (data.cloud.h1 as [number, number][]).slice().sort((a, b) => a[1] - b[1]);
export const D = P.map((p) => P.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])));

/** the Rips complex at scale eps: edges and triangles */
export function complex(eps: number) {
	const edges: [number, number][] = [];
	const tris: [number, number, number][] = [];
	for (let i = 0; i < P.length; i++)
		for (let j = i + 1; j < P.length; j++)
			if (D[i][j] <= eps) {
				edges.push([i, j]);
				for (let k = j + 1; k < P.length; k++) if (D[i][k] <= eps && D[j][k] <= eps) tris.push([i, j, k]);
			}
	return { edges, tris };
}

/** Betti numbers at scale eps, from the diagrams */
export const betti = (eps: number) => ({
	b0: H0.filter(([b, d]) => b <= eps && eps < d).length,
	b1: H1.filter(([b, d]) => b <= eps && eps < d).length
});

/** the two loops (small: points 18–29, big: 0–17) in angular order, each with its H1 pair */
const ring = (ids: number[]) => {
	const cx = ids.reduce((s, i) => s + P[i][0], 0) / ids.length;
	const cy = ids.reduce((s, i) => s + P[i][1], 0) / ids.length;
	return ids.slice().sort((a, b) => Math.atan2(P[a][1] - cy, P[a][0] - cx) - Math.atan2(P[b][1] - cy, P[b][0] - cx));
};
export const LOOPS = [
	{ ids: ring([...Array(12).keys()].map((k) => k + 18)), pair: H1[0] },
	{ ids: ring([...Array(18).keys()]), pair: H1[1] }
];

/** the first scales at which an edge and a triangle appear */
export const FIRST_EDGE = Math.min(...D.flatMap((row, i) => row.filter((_, j) => j > i)));
export const FIRST_TRI = (() => {
	let best = Infinity;
	for (let i = 0; i < P.length; i++)
		for (let j = i + 1; j < P.length; j++)
			for (let k = j + 1; k < P.length; k++) best = Math.min(best, Math.max(D[i][j], D[i][k], D[j][k]));
	return best;
})();
