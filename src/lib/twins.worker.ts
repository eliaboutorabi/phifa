/**
 * Off-main-thread rank tests for tutorial chapter 6. A request replaces the running one of the
 * same kind: the generator is advanced a step at a time, and between steps the worker yields to
 * its message queue, so a newer request stops an older one within one step.
 */
import { oneSteps, manySteps, type OnePart, type ManyPart } from './tutorial/twins';

export type TwinsRequest =
	| { kind: 'one'; id: number; X: number[][]; B: number }
	| { kind: 'many'; id: number; nu: number; rho: number; NW: number; B: number };
export type TwinsReply =
	({ kind: 'one'; id: number } & OnePart) | ({ kind: 'many'; id: number } & ManyPart);

const live = { one: 0, many: 0 };
const pause = () => new Promise<void>((r) => setTimeout(r, 0));

self.onmessage = async (e: MessageEvent<TwinsRequest>) => {
	const m = e.data;
	live[m.kind] = m.id;
	const steps = m.kind === 'one' ? oneSteps(m.X, m.B) : manySteps(m.nu, m.rho, m.NW, m.B);
	for (const part of steps) {
		if (live[m.kind] !== m.id) return;
		(self as unknown as Worker).postMessage({ kind: m.kind, id: m.id, ...part } as TwinsReply);
		await pause();
		if (live[m.kind] !== m.id) return;
	}
};
