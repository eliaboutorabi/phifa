/**
 * Place a narration take on the video's timeline.
 *
 * A take is one ElevenLabs recording of a clip's script with its word timings (written by
 * scripts/narrate.py). The take is cut into sentences at the silences between them, and each
 * sentence is placed after the previous one with an extra pause, so the pictures can breathe.
 * `at(i)` gives the video time at which word i is spoken; scenes are timed from it.
 */
export interface Word {
	w: string;
	t0: number;
	t1: number;
}
export interface Take {
	duration: number;
	words: Word[];
}
export interface Segment {
	/** source times in the take */
	from: number;
	to: number;
	/** video time at which `from` plays */
	start: number;
	/** first and last word index */
	a: number;
	b: number;
}
export interface Placed {
	segments: Segment[];
	/** video time of word i's start and end */
	at: (i: number) => number;
	end: (i: number) => number;
	/** index of the k-th occurrence (from 0) of a word, ignoring case and punctuation */
	find: (word: string, k?: number) => number;
	/** video time at which the narration ends */
	last: number;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9']/g, '');

export function place(take: Take, offset: number, pauses: number[]): Placed {
	const W = take.words;
	const ends: number[] = [];
	W.forEach((w, i) => {
		if (/[.?!]["”’]?$/.test(w.w) && i < W.length - 1) ends.push(i);
	});
	const segs: Segment[] = [];
	let a = 0,
		shift = offset;
	for (let s = 0; s <= ends.length; s++) {
		const b = s < ends.length ? ends[s] : W.length - 1;
		const from = a === 0 ? 0 : (W[a - 1].t1 + W[a].t0) / 2;
		const to = b === W.length - 1 ? take.duration + 0.25 : (W[b].t1 + W[b + 1].t0) / 2;
		segs.push({ from, to, start: from + shift, a, b });
		shift += pauses[s] ?? 0;
		a = b + 1;
	}
	const segOf = (i: number) => segs.find((s) => i >= s.a && i <= s.b)!;
	const at = (i: number) => {
		const s = segOf(i);
		return W[i].t0 - s.from + s.start;
	};
	const end = (i: number) => {
		const s = segOf(i);
		return W[i].t1 - s.from + s.start;
	};
	const find = (word: string, k = 0) => {
		let n = 0;
		for (let i = 0; i < W.length; i++)
			if (norm(W[i].w) === norm(word)) {
				if (n === k) return i;
				n++;
			}
		throw new Error(`word "${word}" (#${k}) not in the take`);
	};
	const lastSeg = segs[segs.length - 1];
	return { segments: segs, at, end, find, last: lastSeg.start + (lastSeg.to - lastSeg.from) };
}
