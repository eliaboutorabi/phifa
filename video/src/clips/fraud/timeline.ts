/**
 * Clip 4, "Fraud and failure" (Studies 2 and 3): the narration take, where its sentences sit on the
 * timeline, and the times every scene keys on.
 */
import take from '../../../public/audio/04-fraud-eli2.json';
import { place } from '../../lib/narration';

export const TAKE = 'audio/04-fraud-eli2.wav';
/** the score from narration/04-fraud.music.json, levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/04-fraud-music.wav';
export const FPS = 60;

/** the chapter card holds alone for a few seconds before the voice */
const OFFSET = 3.2;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [0.6, 0.3, 0.9, 0.2, 0.6, 0.5, 0.8, 0.2, 0.9, 0.2, 0.4, 0.8, 0.3, 0.2, 0.8, 0.7, 0.9, 0.2, 0.3, 0.9, 0.2, 0.3, 0.9, 0.3, 0.8];
const TAIL = 3.4;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
const we = (word: string, k = 0) => N.end(N.find(word, k));
/** start and end of sentence i */
const s = (i: number) => N.segments[i].start;

export const T = {
	// two datasets
	intro: s(0),
	fraud: s(1),
	bao: w('Bao'),
	firmYears: w('firm-years,'),
	sec: w("SEC's"),
	failure: s(2),
	taiwanese: w('Taiwanese'),
	failed: w('hundred', 1),
	five: w('five'),
	altman: w("Altman's"),
	earlier: w('earlier', 0),
	american: w('American'),
	// the maps look like discoveries
	first: s(3),
	ten: s(4),
	twentyTwo: w('twenty-two', 0),
	base: w('base'),
	graph: s(5),
	shuffled: w('shuffled', 0),
	fraudToo: s(6),
	accruals: w('accruals', 0),
	// the danger zone
	zone: s(7),
	uniform: w('uniform.'),
	holds: s(8),
	quarters: w('quarters'),
	none: w('none,'),
	third: w('third'),
	found: w('earlier', 1),
	// the linear-score null
	smooth: s(9),
	nearby: s(10),
	clustering: w('clustering', 0),
	fairNull: s(11),
	same: w('same'),
	disappears: s(12),
	share: s(13),
	predicts: w('predicts.'),
	both: s(14),
	spread: w('spread'),
	inside: s(15),
	empty: w('empty'),
	risky: w('risky'),
	fraudRegion: s(16),
	accruals2: w('accruals', 1),
	// power
	proof: s(17),
	scale: s(18),
	strong: w('strong'),
	moderate: w('moderate'),
	safe: w('safe'),
	hide: we('hide.'),
	rarer: s(19),
	// prediction
	predict: s(20),
	persistence: s(21),
	accounting: w('accounting'),
	adding: s(22),
	hundredth: w('hundredth'),
	thousandths: w('thousandths'),
	// verdict and next
	so: s(23),
	faithfully: w('faithfully.'),
	picture: s(24),
	discovery: w('discovery.'),
	next: s(25),
	payment: w('payment'),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
