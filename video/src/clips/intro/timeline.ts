/**
 * Clip 1, "Hello, and here is a summary of what to expect": the narration take, where its
 * sentences sit on the timeline, and the times every scene keys on.
 *
 * To switch voices, record a new take with scripts/narrate.py and point TAKE at it.
 */
import take from '../../../public/audio/01-intro-eli2.json';
import { place } from '../../lib/narration';

/** ELI's take with the question re-recorded (scripts/retake.py, splice.py: version A), levelled by master.py */
export const TAKE = 'audio/01-intro-eli2.wav';
/** the score from narration/01-intro.music.json (seed 5), levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/01-intro-music.wav';
export const FPS = 60;

/** narration starts here (s) */
const OFFSET = 0.8;
/** extra pause after each sentence (s) */
const PAUSES = [0.15, 0.2, 0.1, 0.45, 0, 0, 1.4];
/** picture held after the last word (s) */
const TAIL = 2.4;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
const we = (word: string, k = 0) => N.end(N.find(word, k));

export const T = {
	hello: w('Hello,'),
	tda: w('Topological'),
	shape: w('shape'),
	loops: w('loops'),
	pockets: w('pockets'),
	cycles: w('cycles'),
	networksEnd: we('networks.'),
	ask: w('We', 0),
	one: w('one'),
	what: w('what'),
	does: w('does'),
	topology: w('topology', 0),
	add: w('add?'),
	test: w('Five'),
	five: w('Five'),
	null: w('null'),
	keeps: w('keep'),
	know: we('know.'),
	four: w('four,'),
	nothing: w('nothing'),
	newEnd: we('new.'),
	fifth: w('fifth,'),
	money: w('money'),
	circle: w('circle,'),
	helps: w('helps.'),
	lets: w("Let's"),
	there: we('there.'),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
