/**
 * Clip 2, "The tools": the narration take, where its sentences sit on the timeline, and the
 * times every scene keys on.
 */
import take from '../../../public/audio/02-tools-eli.json';
import { place } from '../../lib/narration';

export const TAKE = 'audio/02-tools-eli.wav';
/** the score from narration/02-tools.music.json (seed 11), levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/02-tools-music.wav';
export const FPS = 60;

const OFFSET = 0.6;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [0.1, 0.5, 0.2, 0.2, 0.2, 0.5, 0.1, 0, 0.7, 0, 0.1, 0.1, 0.4, 0.8, 0, 0.2, 0.8, 0.4, 0.4, 0.4, 0.7, 0, 0.6];
const TAIL = 3.2;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
const we = (word: string, k = 0) => N.end(N.find(word, k));

export const T = {
	every: w('Every'),
	here: w('Here'),
	hereEnd: we('are.'),
	// the filtration
	take: w('Take'),
	ball: w('ball', 0),
	each: we('one.'),
	two: w('two', 0),
	edge: w('edge.'),
	three: w('three'),
	triangle: w('triangle.'),
	grow: w('grow', 1),
	merge: w('merge,'),
	loops: w('loops', 0),
	open: w('open,'),
	fillIn: we('in', 2),
	ph: w('Persistent'),
	scale: w('scale', 0),
	born: w('born,'),
	dies: w('dies.'),
	bar: w('bar.'),
	long: w('Long'),
	short: w('short'),
	noise: we('noise.'),
	// landscapes
	finance: w('finance,'),
	norm: w('norm', 0),
	landscape: w('landscape.'),
	show: w('show'),
	power: w('power'),
	lengths: we('lengths.'),
	double: w('Double'),
	four: w('four'),
	whatever: w('whatever'),
	volatility: w('volatility,'),
	raises: we('norm', 3),
	// the factor
	gaussian: w('Gaussian'),
	elliptical: w('elliptical', 0),
	expected: w('expected'),
	variance: w('variance'),
	factor: w('factor'),
	tails: we('tails', 0),
	// Ball Mapper
	second: w('second'),
	ballMapper: w('Ball', 1),
	radius: w('radius,'),
	joins: w('joins'),
	sharePoint: we('point.'),
	colour: w('Colour'),
	risk: w('risk'),
	gathers: we('gathers.'),
	// null models
	pictures: w('Pictures'),
	fair: w('fair'),
	nullModel: w('null', 0),
	keeps: w('keeps', 0),
	know: w('know,'),
	nothingElse: we('else.'),
	window: w('window'),
	twin: w('twin:'),
	random: w('random'),
	firms: w('firms,'),
	shuffled: w('shuffled'),
	score: we('score.'),
	payment: w('payment'),
	rewiring: w('rewiring'),
	breaks: w('breaks'),
	cycles: we('cycles.'),
	// verdict and next
	beats: w('beats'),
	something: we('something.'),
	not: w('not,'),
	nothingNew: we('new.'),
	with: w('With', 3),
	markets: w('markets.'),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
