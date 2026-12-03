/**
 * The landing page's Study 5 numbers, read at build time from results/aml.json (passed on alone,
 * so the page does not ship the whole results file).
 */
import A from '../../results/aml.json';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const d = A.datasets;
	const g = (e: { d_ap: number; d_ap_ci: number[] }) => ({
		d: e.d_ap,
		lo: e.d_ap_ci[0],
		hi: e.d_ap_ci[1]
	});
	return {
		aml: {
			transfers: d.transxion.data.transactions + d.amlworld.data.transactions,
			cyclicTx: g(d.transxion.ens.strata.cyclic.pairs['+FLOW -> +TOPO']),
			cyclicAml: g(d.amlworld.ens.strata.cyclic.pairs['+FLOW -> +TOPO']),
			allTx: g(d.transxion.ens.pairs['+FLOW -> +TOPO']),
			allAml: g(d.amlworld.ens.pairs['+FLOW -> +TOPO'])
		}
	};
};
