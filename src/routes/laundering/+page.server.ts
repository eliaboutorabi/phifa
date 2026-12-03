/**
 * Study 5 numbers, read at build time from the committed results (the same files the paper's
 * tables and macros are generated from by analysis/make_tables.py). Only what the page shows is
 * passed on, so the page does not ship the whole results file.
 */
import A from '../../../results/aml.json';
import V from '../../../results/aml_verify.json';
import LF from '../../../results/aml_lenfree.json';
import type { PageServerLoad } from './$types';

type Iv = [number, number];
interface Fit {
	ap: number;
	ap_ci: Iv;
	f1: number;
}
interface Diff {
	d_ap: number;
	d_ap_ci: Iv;
	d_f1: number;
	d_f1_ci: Iv;
}

/** The part of a data set's entry in results/aml.json that the page reads. */
interface Dataset {
	data: {
		transactions: number;
		accounts: number;
		laundering: number;
		transactions_raw: number;
		laundering_raw: number;
	};
	test_pos: number;
	test_schemes: number;
	/** single model fits */
	ladder: Record<string, Fit>;
	pairs: Record<string, Diff>;
	hp_B_pairs: Record<string, Diff>;
	cyclic_return_distance: { n: number; two: number; three_to_five: number; six_plus: number };
	coverage: Record<string, { laundering: number; normal: number }>;
	/** bagged ensembles */
	ens: {
		ladder: Record<string, Fit>;
		stress: Record<string, Fit>;
		null: Record<string, Fit>;
		pairs: Record<string, Diff>;
		null_pairs: Record<string, Diff>;
		stress_pairs: Record<string, Diff>;
		stress_strata: Record<'cyclic' | 'acyclic', { pairs: Record<string, Diff> }>;
		pair_pairs: Record<string, Diff>;
		strata: Record<
			'cyclic' | 'acyclic',
			{ n_pos: number; '+FLOW': Fit; pairs: Record<string, Diff> }
		>;
		pair_strata: { cyclic: { pairs: Record<string, Diff> } };
		typology?: Record<string, Record<string, { n: number; recall: number }>>;
	};
}

/** The part of a data set's entry in results/aml_lenfree.json that the page reads. */
interface Lenfree {
	stress_pairs: Record<string, Diff>;
	strata: { cyclic: { pairs: Record<string, Diff> } };
	laundering_feature_medians: Record<
		string,
		{ clean: number; stressed: number; clean_cyclic: number | null; stressed_cyclic: number | null }
	>;
	pair_overlap?: { same_direction_normal: number };
}

const SETS = ['+FLOW', '+PAIR', '+CYC', '+TOPO', '+CYC+TOPO'] as const;
const VS = ['+CYC', '+TOPO', '+CYC+TOPO'] as const;

const diff = (e: Diff) => ({ d: e.d_ap, lo: e.d_ap_ci[0], hi: e.d_ap_ci[1] });
/** a difference read the other way round */
const neg = (e: { d: number; lo: number; hi: number }) => ({ d: -e.d, lo: -e.hi, hi: -e.lo });

function dataset(key: 'transxion' | 'amlworld') {
	const D = (A.datasets as unknown as Record<string, Dataset>)[key];
	const E = D.ens;
	const fit = (f: Fit) => ({ ap: f.ap, lo: f.ap_ci[0], hi: f.ap_ci[1], f1: f.f1 });
	const ladder = Object.fromEntries(SETS.map((k) => [k, fit(E.ladder[k])]));
	const stress = Object.fromEntries(['+FLOW', ...VS].map((k) => [k, fit(E.stress[k])]));
	const nul = Object.fromEntries(VS.map((k) => [k, { ap: E.null[k].ap }]));
	const vsBase = (src: Record<string, Diff>) =>
		Object.fromEntries(VS.map((k) => [k, diff(src[`+FLOW -> ${k}`])]));
	const strata = Object.fromEntries(
		(['cyclic', 'acyclic'] as const).map((s) => [
			s,
			{
				n: E.strata[s].n_pos,
				base: E.strata[s]['+FLOW'].ap,
				gain: vsBase(E.strata[s].pairs)
			}
		])
	);
	const pairCyc = E.pair_strata.cyclic.pairs;
	const single = D.ladder;
	// the length-free parts of T: H, the Hodge shares; S, the same-component flag
	const L = (LF as unknown as Record<string, Lenfree | undefined>)[key];
	const circ = L?.laundering_feature_medians.hodge_edge_share;
	const lenfree =
		L && circ
			? {
					stressHodge: diff(L.stress_pairs['+FLOW -> +HODGE']),
					stressHodgeScc: diff(L.stress_pairs['+FLOW -> +HODGE+SCC1']),
					cycHodge: diff(L.strata.cyclic.pairs['+FLOW -> +HODGE']),
					// what component size and return distance add to H + S under the attack: T minus (H + S)
					stressLen: neg(diff(L.stress_pairs['+TOPO -> +HODGE+SCC1'])),
					circ: {
						clean: circ.clean,
						stressed: circ.stressed,
						cycClean: circ.clean_cyclic,
						cycStressed: circ.stressed_cyclic
					},
					pairSame: L.pair_overlap?.same_direction_normal ?? null
				}
			: null;
	return {
		n: D.data.transactions,
		accounts: D.data.accounts,
		laundering: D.data.laundering,
		testPos: D.test_pos,
		late: {
			n: D.data.transactions_raw - D.data.transactions,
			laundering: D.data.laundering_raw - D.data.laundering
		},
		schemes: D.test_schemes,
		ladder,
		stress,
		null: nul,
		gain: vsBase(E.pairs),
		cycToBoth: diff(E.pairs['+CYC -> +CYC+TOPO']),
		nullGain: vsBase(E.null_pairs),
		stressGain: vsBase(E.stress_pairs),
		stressStrata: {
			cyclic: vsBase(E.stress_strata.cyclic.pairs),
			acyclic: vsBase(E.stress_strata.acyclic.pairs)
		},
		lenfree,
		strata,
		pair: {
			cycFlowPair: diff(pairCyc['+FLOW -> +PAIR']),
			cycPairTopo: diff(pairCyc['+PAIR -> +TOPO']),
			cycPairBoth: diff(pairCyc['+PAIR -> +CYC+TOPO']),
			allPairTopo: diff(E.pair_pairs['+PAIR -> +TOPO'])
		},
		ret: D.cyclic_return_distance,
		sccShare: {
			laundering: D.coverage['endpoints in one SCC'].laundering,
			normal: D.coverage['endpoints in one SCC'].normal
		},
		single: {
			raw: single.RAW.ap,
			deg: single['+DEG'].ap,
			rawTopo: single['RAW+TOPO'].ap
		},
		hp: {
			a: diff(D.pairs['+FLOW -> +CYC']),
			b: diff(D.hp_B_pairs['+FLOW -> +CYC'])
		},
		typology: E.typology
			? {
					cycle: {
						n: E.typology['+FLOW'].CYCLE.n,
						base: E.typology['+FLOW'].CYCLE.recall,
						topo: E.typology['+TOPO'].CYCLE.recall
					}
				}
			: null
	};
}

export const load: PageServerLoad = () => {
	const P = V.planted_rings;
	const lengths = P.lengths;
	const det = P.detect as unknown as Record<
		string,
		{
			exact_cycle_le5: number;
			temporal_cycle_le5: number;
			scc_same: number;
			hodge_grad_share_below_q05: number;
			hodge_grad_share_median: number;
			hodge_grad_share_auc: number;
		}
	>;
	return {
		protocol: A.protocol,
		tx: dataset('transxion'),
		aml: dataset('amlworld'),
		verify: {
			tests: V.unit_tests.passed,
			testsTotal: V.unit_tests.total,
			recount: V.recount.transxion.cycles_checked + V.recount.amlworld.cycles_checked,
			planted: {
				nRings: P.n_rings,
				q05: P.hodge_grad_share_q05_normal,
				normal: P.normal_rates,
				rows: lengths.map((L) => ({
					L,
					exact: det[L].exact_cycle_le5,
					temporal: det[L].temporal_cycle_le5,
					scc: det[L].scc_same,
					hodge: det[L].hodge_grad_share_below_q05,
					gradMedian: det[L].hodge_grad_share_median,
					auc: det[L].hodge_grad_share_auc
				}))
			}
		}
	};
};
