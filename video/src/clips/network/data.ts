/** Clip 5's data (scripts/prepare-network.py). */
import raw from '../../data/network.json';

type CI = { mean: number; lo: number; hi: number };
export const D = raw as unknown as {
	graph: { nodes: number; edges: number; weak_components: number; strong_components_larger_than_one: number };
	counts: { labelled: number; illicit: number; licit: number; test: number; testIllicit: number; train: number; base: number };
	ego: {
		tx: number;
		step: number;
		label: number;
		cls: number[];
		hop: number[];
		xy: [number, number][];
		edges: [number, number, number, number][];
		order: number[];
		deaths: number[];
		births: number[];
		cycles: number[][];
	};
	adds: { label: string; rf: CI; hgb: CI }[];
	allAP: { rf: number; hgb: number };
	blocks: { key: string; label: string; rf: number; hgb: number }[];
	geoVsTopo: { rf: CI; hgb: CI };
	models: { label: string; ap: number; seeds?: number[] }[];
	weber: [string, number][];
	shutdown: {
		steps: number[];
		n: number[];
		illicit: number[];
		rfAF: number[];
		rfTopo: number[];
		gcn: number[];
		apPost: { AF: number; topo: number };
		f1Pre: number;
		apPre: number;
		postN: number;
		postIllicit: number;
	};
	cycles: Record<'near_coarse' | 'near_exact' | 'on_coarse' | 'on_exact', { illicit_in_cyclic_obs: number; illicit_in_cyclic_null_mean: number; ratio_obs_to_null: number; p_low: number; share_labelled_in_cycle: number }> & {
		rates: { near: number; far: number };
	};
};

export const fmt = (v: number) => v.toLocaleString('en-US');
export const signed = (v: number, d = 3) => (Math.abs(v) < 0.5 * 10 ** -d ? '0' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(d));
