/**
 * Clip 3, "Markets" (Study 1): the narration take, where its sentences sit on the timeline, and
 * the times every scene keys on.
 */
import take from '../../../public/audio/03-markets-eli2.json';
import { place } from '../../lib/narration';

export const TAKE = 'audio/03-markets-eli2.wav';
/** the score from narration/03-markets.music.json, levelled to -20 LUFS by scripts/master.py */
export const MUSIC = 'audio/03-markets-music.wav';
export const FPS = 60;

/** the chapter card holds alone for a few seconds before the voice */
const OFFSET = 3.2;
/** extra pause after each sentence (s): longer where the scene changes */
const PAUSES = [0.2, 0.3, 0.8, 0.8, 0.2, 0.9, 0.2, 0.4, 0, 0.3, 0.8, 0.2, 0.9, 0.2, 0.4, 0.6, 0.3, 0.1, 0.8, 0.8, 0.9, 0.3, 0.4, 0.8];
const TAIL = 3.4;

export const N = place(take, OFFSET, PAUSES);
const w = (word: string, k = 0) => N.at(N.find(word, k));
const we = (word: string, k = 0) => N.end(N.find(word, k));
/** start and end of sentence i */
const s = (i: number) => N.segments[i].start;
const e = (i: number) => N.segments[i].start + (N.segments[i].to - N.segments[i].from);

export const T = {
	// the origin: Gidea and Katz
	in2018: s(0),
	shapes: w('shapes.'),
	each: s(1),
	fifty: w('fifty', 0),
	cloud: w('cloud'),
	dims: w('dimensions.'),
	year: s(2),
	dotcom: w('dot-com', 0),
	lehman: w('Lehman,', 0),
	variance: w('variance', 0),
	steadily: we('steadily.'),
	// ten markets
	rebuilt: s(3),
	years: w('thirty-five'),
	nine: w('nine'),
	bitcoin: w('Bitcoin.'),
	// the Gaussian expectation
	first: s(4),
	gaussian: w('Gaussian', 0),
	covariance: w('covariance', 0),
	explains: s(5),
	fortyFive: w('forty-five'),
	almost: w('almost'),
	nullDraw: w('null', 0),
	// the twins
	second: s(6),
	against: s(7),
	eight: w('eight'),
	notFive: we('five.'),
	cause: s(8),
	returns: s(9),
	dense: w('dense'),
	middling: w('middling'),
	elliptical: s(10),
	gone: we('gone.'),
	// ten markets, calibrated
	across: s(11),
	truly: w('truly'),
	departs: s(12),
	fewer: w('fewer', 1),
	// the trends
	third: s(13),
	under: s(14),
	replicate: w('replicate.'),
	but: s(15),
	common: w('common:'),
	none: w('none'),
	knows: s(16),
	trendsToo: w('trends', 2),
	volatility: s(17),
	correlation: s(18),
	// drawdowns and forecasts
	drawdowns: s(19),
	seven: w('seven,'),
	chance: w('chance'),
	out: s(20),
	vix: w('VIX,'),
	month: w("month's"),
	// verdict and next
	so: s(21),
	noisy: w('noisy'),
	fair: s(22),
	nothingNew: we('new.'),
	matters: s(23),
	statistic: we('statistic.'),
	next: s(24),
	fraud: w('fraud'),
	sEnd: e(24),
	end: N.last + TAIL
};

export const DURATION = Math.ceil(T.end * FPS);
