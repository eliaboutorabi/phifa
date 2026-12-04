/**
 * Clip 7, "What it means" (the paper's discussion and conclusion): the narration take, where its
 * sentences sit on the timeline, and the times every scene keys on.
 */
import take from '../../../public/audio/07-meaning-eli2.json';
import { place } from '../../lib/narration';

/** ELI's take with two stuttered sentences re-recorded (scripts/retake.py, splice.py), levelled by master.py */
export const TAKE = 'audio/07-meaning-eli2.wav';
/** the score from narration/07-meaning.music.json, levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/07-meaning-music.wav';
export const FPS = 60;

/** the chapter card holds alone before the voice */
const OFFSET = 2.6;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [1.0, 0.3, 0.8, 0.3, 0.3, 0.8, 0.3, 0.8, 1.2, 0.5, 0.6, 0.3, 0.3, 0.9, 1.0, 1.2, 0.4];
const TAIL = 4.0;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
/** start of sentence i */
const s = (i: number) => N.segments[i].start;

export const T = {
	// the question
	question: s(0),
	add: w('add?'),
	// the five studies
	markets: s(1),
	crash: w('crash'),
	twins: s(2),
	vix: w('VIX.'),
	firms: s(3),
	linear: w('linear'),
	shuffle: s(4),
	local: s(5),
	bitcoin: s(6),
	nothing: s(7),
	fewer: w('fewer'),
	round: s(8),
	fewPoints: w('few'),
	none: w('none'),
	// the burden of proof
	useless: s(9),
	burden: s(10),
	nullModel: s(11),
	statistic: s(12),
	test: s(13),
	splits: w('splits'),
	intervals: w('intervals'),
	// seven standards
	seven: s(14),
	secondMoment: w('second-moment'),
	causality: w('causality'),
	placebo: w('placebo'),
	// the next test
	next: s(15),
	ledgers: w('ledgers'),
	returnTo: w('return'),
	knows: w('knows', 1),
	// thanks
	thanks: s(16),
	linked: s(17),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
