/**
 * The page side of twins.worker.ts. Each kind of request has one live job: a new request
 * supersedes the running one, and only replies to the live job are delivered. Without worker
 * support the same steps run on the main thread, one per animation frame.
 */
import type { TwinsReply, TwinsRequest } from './twins.worker';
import { oneSteps, manySteps, type OnePart, type ManyPart } from './tutorial/twins';

type Kind = 'one' | 'many';

export class TwinsClient {
	private worker: Worker | null = null;
	private live = { one: 0, many: 0 };
	private seq = 0;
	private cbs: { one?: (p: OnePart) => void; many?: (p: ManyPart) => void } = {};

	constructor() {
		try {
			this.worker = new Worker(new URL('./twins.worker.ts', import.meta.url), { type: 'module' });
			this.worker.onmessage = (e: MessageEvent<TwinsReply>) => this.receive(e.data);
			this.worker.onerror = () => {
				this.worker?.terminate();
				this.worker = null;
			};
		} catch {
			this.worker = null;
		}
	}

	one(X: number[][], B: number, cb: (p: OnePart) => void) {
		const id = (this.live.one = ++this.seq);
		this.cbs.one = cb;
		if (this.worker) this.worker.postMessage({ kind: 'one', id, X, B } satisfies TwinsRequest);
		else this.local('one', id, oneSteps(X, B));
	}

	many(nu: number, rho: number, NW: number, B: number, cb: (p: ManyPart) => void) {
		const id = (this.live.many = ++this.seq);
		this.cbs.many = cb;
		if (this.worker)
			this.worker.postMessage({ kind: 'many', id, nu, rho, NW, B } satisfies TwinsRequest);
		else this.local('many', id, manySteps(nu, rho, NW, B));
	}

	destroy() {
		this.live = { one: -1, many: -1 };
		this.worker?.terminate();
		this.worker = null;
	}

	private receive(m: TwinsReply) {
		if (m.id !== this.live[m.kind]) return;
		if (m.kind === 'one') this.cbs.one?.(m);
		else this.cbs.many?.(m);
	}

	private local(kind: Kind, id: number, steps: Generator<OnePart> | Generator<ManyPart>) {
		const step = () => {
			if (this.live[kind] !== id) return;
			const r = steps.next();
			if (r.done) return;
			if (kind === 'one') this.cbs.one?.(r.value as OnePart);
			else this.cbs.many?.(r.value as ManyPart);
			requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}
}
