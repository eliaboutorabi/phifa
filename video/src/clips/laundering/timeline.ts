/**
 * Clip 6, "Laundering rings" (Study 5): the narration take, where its sentences sit on the
 * timeline, and the times every scene keys on.
 */
import take from '../../../public/audio/06-laundering-eli4.json';
import { place } from '../../lib/narration';

export const TAKE = 'audio/06-laundering-eli4.wav';
/** the score from narration/06-laundering.music.json, levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/06-laundering-music.wav';
export const FPS = 60;

/** the chapter card holds alone for a few seconds before the voice */
const OFFSET = 3.2;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [0.3, 0.9, 0.3, 0.9, 0.2, 0.4, 0.9, 0.2, 0.3, 0.3, 0.3, 0.9, 0.2, 0.6, 0.4, 0.3, 0.9, 0.2, 0.3, 0.4, 0.9, 0.3, 0.3, 0.9, 0.4, 0.3, 0.4, 0.3, 0.9, 0.3, 0.8];
const TAIL = 3.4;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
/** start of sentence i */
const s = (i: number) => N.segments[i].start;

export const T = {
	// money that comes back
	ring: s(0),
	round: s(1),
	directed: w('directed'),
	// the benchmarks
	data: s(2),
	transxion: w('TransXion,'),
	amlworld: w('AMLworld,'),
	synthetic: s(3),
	// the features
	chance: s(4),
	exact: s(5),
	exactFive: w('five', 1),
	lengthFree: s(6),
	scc: w('strongly'),
	wayBack: w('shortest'),
	hodge: w('Hodge', 0),
	downhill: w('downhill'),
	goesRound: w('goes', 0),
	// the positive control
	control: s(7),
	plant: s(8),
	exactCounts: s(9),
	none: w('none'),
	components: s(10),
	flag: w('flag'),
	hodgeTells: s(11),
	// degrees, ensembles, the average
	bench: s(12),
	degrees: s(13),
	match: w('match'),
	single: s(14),
	ensembles: w('ensembles,'),
	schemes: w('schemes.'),
	average: s(15),
	intervals: s(16),
	exclude: w('exclude'),
	// the split
	split: s(17),
	third: s(18),
	thirteen: w('thirteen'),
	gainCyc: s(19),
	tenth: w('tenth'),
	fifth: w('fifth'),
	rest: s(20),
	alarms: w('alarms.'),
	// round trips
	roundTrip: s(21),
	pairwise: w('pairwise'),
	most: s(22),
	longer: s(23),
	beyond: w('beyond', 1),
	viaComponents: w('components', 2),
	// checks
	real: s(24),
	rewired: w('rewired'),
	move: s(25),
	stress: s(26),
	intermediary: w('intermediary,'),
	loss: w('loss.'),
	noCap: s(27),
	cancel: w('cancel'),
	keeps: s(28),
	notRound: w('not'),
	// verdict and next
	so: s(29),
	step: w('step.'),
	clearest: s(30),
	small: w('small.'),
	next: s(31),
	means: w('means.'),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
