/**
 * Clip 5, "Payment networks" (Study 4): the narration take, where its sentences sit on the
 * timeline, and the times every scene keys on.
 */
import take from '../../../public/audio/05-network-eli2.json';
import { place } from '../../lib/narration';

export const TAKE = 'audio/05-network-eli2.wav';
/** the score from narration/05-network.music.json, levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/05-network-music.wav';
export const FPS = 60;

/** the chapter card holds alone for a few seconds before the voice */
const OFFSET = 3.2;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [0.3, 0.9, 0.2, 0.9, 0.3, 0.6, 0.3, 0.8, 0.3, 0.9, 0.3, 0.3, 0.4, 0.9, 0.9, 0.3, 0.9, 0.3, 0.9, 0.4, 0.8];
const TAIL = 3.4;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
const we = (word: string, k = 0) => N.end(N.find(word, k));
/** start of sentence i */
const s = (i: number) => N.segments[i].start;

export const T = {
	// clouds and graphs
	cloud: s(0),
	relational: s(1),
	payments: w('payments,'),
	cycle: w('cycle', 0),
	// the benchmark
	data: s(2),
	weber: w('Weber'),
	bitcoin: w('Bitcoin', 0),
	fortyNine: w('forty-nine'),
	illicit: w('illicit.'),
	train: s(3),
	thirtyFour: w('thirty-four'),
	fifteen: w('fifteen.'),
	// payments only flow forward; a cycle splits and merges
	spend: s(4),
	never: w('never'),
	split: s(5),
	merge: w('merge'),
	// the neighbourhood's persistence
	each: s(6),
	deep: w('deep,'),
	homology: w('homology,'),
	long: w('long'),
	measure: s(7),
	// what it adds
	own: s(8),
	thousandths: s(9),
	few: w('few'),
	intervals: w('intervals'),
	hundredth: w('hundredth.'),
	// geometry, not homology
	alone: s(10),
	geometry: s(11),
	notHomology: w('homology', 1),
	trees: s(12),
	tree: w('tree,'),
	records: w('records'),
	summarise: s(13),
	better: w('better', 0),
	// graph neural networks
	gnn: s(14),
	falls: w('falls'),
	forest: w('forest'),
	// the dark market
	dark: s(15),
	fortyThree: w('forty-three,'),
	failed: w('failed.'),
	noHelp: s(16),
	// cycles
	cycles: s(17),
	near: s(18),
	fewer: w('fewer'),
	though: w('though'),
	// verdict and next
	so: s(19),
	reason: w('reason'),
	origin: s(20),
	returns: w('returns'),
	next: s(21),
	rings: w('laundering'),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
export { we };
