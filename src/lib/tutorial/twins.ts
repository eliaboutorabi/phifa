/**
 * The rank-test computations of tutorial chapter 6, written as generators that yield partial
 * results, so that the same code can run in twins.worker.ts or, without workers, a step per
 * frame on the page.
 */
import { rips, landscapeNorm } from '../tda/index';
import {
	equicorr,
	studentCloud,
	gaussianTwin,
	ellipticalTwin,
	permutationTwin,
	rankBelow
} from './sim';

export type Twin = 'perm' | 'gauss' | 'ellip';
export const TWINS: Twin[] = ['perm', 'gauss', 'ellip'];

export const norm = (X: number[][]) => landscapeNorm(rips(X).h1, 1);
export const drawTwin = (k: Twin, X: number[][], s: number) =>
	k === 'perm' ? permutationTwin(X, s) : k === 'gauss' ? gaussianTwin(X, s) : ellipticalTwin(X, s);

export interface OnePart {
	obs: number;
	perm: number[];
	gauss: number[];
	ellip: number[];
	done: boolean;
}
export interface ManyPart {
	ranks: Record<Twin, number[]>;
	progress: number;
	done: boolean;
}

/** The norm of one window and of B twins of each kind, one round of three twins per step. */
export function* oneSteps(X: number[][], B: number): Generator<OnePart> {
	const out = { obs: norm(X), perm: [] as number[], gauss: [] as number[], ellip: [] as number[] };
	for (let b = 0; b < B; b++) {
		for (const t of TWINS) out[t].push(norm(drawTwin(t, X, 31 * b + 5)));
		yield {
			obs: out.obs,
			perm: [...out.perm],
			gauss: [...out.gauss],
			ellip: [...out.ellip],
			done: b === B - 1
		};
	}
}

/** Ranks of NW Student-t windows among B twins of each kind, one twin kind per step. */
export function* manySteps(nu: number, rho: number, NW: number, B: number): Generator<ManyPart> {
	const out: Record<Twin, number[]> = { perm: [], gauss: [], ellip: [] };
	for (let w = 0; w < NW; w++) {
		const Xw = studentCloud(50, equicorr(4, rho), nu, 5000 + w);
		const obs = norm(Xw);
		for (const t of TWINS) {
			const nulls = Array.from({ length: B }, (_, b) => norm(drawTwin(t, Xw, 97 * w + 13 * b + 1)));
			out[t].push(rankBelow(obs, nulls));
			const last = t === TWINS[TWINS.length - 1];
			yield {
				ranks: { perm: [...out.perm], gauss: [...out.gauss], ellip: [...out.ellip] },
				progress: (w + (last ? 1 : 0)) / NW,
				done: last && w === NW - 1
			};
		}
	}
}
