/** Clip 6's data (scripts/prepare-laundering.py, from results/aml.json and results/aml_lenfree.json). */
import raw from '../../data/laundering.json';

/** a difference in average precision with its 95% cluster-bootstrap interval */
export type Delta = { d: number; lo: number; hi: number };
type Sets<K extends string> = Record<K, Delta>;

export type Bench = {
	n: number;
	pos: number;
	acc: number;
	testPos: number;
	nTest: number;
	schemes: number;
	first: string;
	last: string;
	single: { raw: number; deg: number; rawTopo: number };
	singleCyc: { A: Delta; B: Delta };
	base: { ap: number; lo: number; hi: number };
	reps: number;
	seeds: number;
	pairs: Record<'cyc' | 'topo' | 'both', Delta & { reps: number[] }>;
	strata: Record<'cyclic' | 'acyclic', { n: number; base: number; cyc: Delta; topo: Delta }>;
	share: { laundering: number; normal: number };
	returns: { n: number; two: number; threeToFive: number; sixPlus: number };
	pair: Sets<'cycFlowPair' | 'cycPairTopo' | 'cycPairBoth' | 'pairTopo' | 'pairBoth'>;
	null: Sets<'cyc' | 'topo' | 'both'>;
	stress: Sets<'cyc' | 'topo'>;
	stressAP: { base: number; cyc: number; topo: number };
	cleanAP: { base: number; cyc: number; topo: number };
	stressScc: number;
	stressStrata: Record<'cyclic' | 'acyclic', Sets<'cyc' | 'topo'>>;
	lenfree: {
		clean: Sets<'hodge' | 'hodgeScc' | 'topo'>;
		cleanCyc: Sets<'hodge' | 'hodgeScc' | 'topo'>;
		stress: Sets<'hodge' | 'hodgeScc' | 'topo'>;
		stressCyc: Sets<'hodge' | 'hodgeScc' | 'topo'>;
		circCyc: { clean: number; stressed: number };
		stressLen: Delta;
	};
};

export const D = raw as unknown as {
	tx: Bench;
	aml: Bench;
	control: {
		lengths: number[];
		rings: number;
		exact: number[];
		scc: number[];
		hodge: number[];
		auc: number[];
		normal: { exact: number; scc: number; hodge: number };
		normalEdges: number;
	};
	multiPnaAP: number;
	protocol: { blockHours: number; hubCap: number };
};

export const BENCH = [
	{ key: 'tx', name: 'TransXion', b: D.tx },
	{ key: 'aml', name: 'AMLworld', b: D.aml }
] as const;

export const fmt = (v: number) => v.toLocaleString('en-US');
export const signed = (v: number, d = 3) => (Math.abs(v) < 0.5 * 10 ** -d ? '0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d));
export const pct = (v: number, d = 1) => `${(100 * v).toFixed(d)}%`;
