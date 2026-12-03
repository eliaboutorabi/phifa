<script lang="ts" generics="T extends string | number">
	/**
	 * A segmented control: one choice among a few, with a soft highlight that glides to the
	 * chosen option. Keyboard: arrow keys move the choice, as in a radio group. On a narrow screen
	 * the row scrolls sideways rather than wrapping.
	 */
	import { onMount } from 'svelte';

	interface Opt {
		value: T;
		label: string;
		title?: string;
	}
	interface Props {
		options: readonly (T | Opt)[];
		value: T | null;
		onchange?: (v: T) => void;
		label?: string;
		size?: 'sm' | 'md';
	}
	let { options, value = $bindable(), onchange, label, size = 'md' }: Props = $props();

	const opts = $derived(
		options.map((o): Opt => (typeof o === 'object' ? o : { value: o, label: String(o) }))
	);

	let group: HTMLDivElement;
	let ready = $state(false);
	let animate = $state(false);
	let ind = $state({ x: 0, y: 0, w: 0, h: 0, show: false });
	// when the row scrolls, its edges fade where more options are hidden
	let fadeL = $state(false);
	let fadeR = $state(false);
	function edges() {
		if (!group) return;
		fadeL = group.scrollLeft > 1;
		fadeR = group.scrollLeft + group.clientWidth < group.scrollWidth - 1;
	}

	function place() {
		if (!group) return;
		const el = group.querySelector<HTMLElement>('[aria-checked="true"]');
		if (!el) {
			ind = { ...ind, show: false };
			return;
		}
		ind = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight, show: true };
		edges();
	}

	function pick(v: T) {
		if (v === value) return;
		value = v;
		onchange?.(v);
	}

	function key(e: KeyboardEvent, i: number) {
		const d =
			e.key === 'ArrowRight' || e.key === 'ArrowDown'
				? 1
				: e.key === 'ArrowLeft' || e.key === 'ArrowUp'
					? -1
					: 0;
		if (!d) return;
		e.preventDefault();
		const j = (i + d + opts.length) % opts.length;
		pick(opts[j].value);
		const btn = group.querySelectorAll<HTMLButtonElement>('button')[j];
		btn?.focus();
	}

	$effect(() => {
		void value;
		void opts;
		place();
		// keep the chosen option in view when the row scrolls
		const el = group?.querySelector<HTMLElement>('[aria-checked="true"]');
		if (el && group.scrollWidth > group.clientWidth) {
			const l = el.offsetLeft - 8;
			const r = el.offsetLeft + el.offsetWidth + 8;
			if (l < group.scrollLeft || r > group.scrollLeft + group.clientWidth)
				group.scrollTo({ left: l, behavior: animate ? 'smooth' : 'auto' });
		}
	});

	onMount(() => {
		place();
		ready = true;
		// let the first placement land without sliding in from the left
		requestAnimationFrame(() => (animate = true));
		const ro = new ResizeObserver(place);
		ro.observe(group);
		void document.fonts?.ready.then(place);
		return () => ro.disconnect();
	});
</script>

<div
	class="seg {size}"
	class:ready
	class:animate
	class:fade-l={fadeL}
	class:fade-r={fadeR}
	onscroll={edges}
	role="radiogroup"
	aria-label={label}
	bind:this={group}
>
	<span
		class="ind"
		class:show={ind.show}
		style:width="{ind.w}px"
		style:height="{ind.h}px"
		style:transform="translate({ind.x}px, {ind.y}px)"
		aria-hidden="true"
	></span>
	{#each opts as o, i (o.value)}
		<button
			type="button"
			role="radio"
			aria-checked={o.value === value}
			tabindex={o.value === value || (value == null && i === 0) ? 0 : -1}
			title={o.title}
			onclick={() => pick(o.value)}
			onkeydown={(e) => key(e, i)}
		>
			{o.label}
		</button>
	{/each}
</div>

<style>
	.seg {
		position: relative;
		display: inline-flex;
		max-width: 100%;
		min-width: 0;
		gap: 2px;
		padding: 3px;
		border-radius: 999px;
		background: var(--well);
		border: 1px solid var(--line-faint);
		overflow-x: auto;
		scrollbar-width: none;
		font-family: var(--font-ui);
		vertical-align: middle;
	}
	.seg::-webkit-scrollbar {
		display: none;
	}
	.seg.fade-r {
		mask-image: linear-gradient(to right, #000 calc(100% - 2rem), transparent);
	}
	.seg.fade-l {
		mask-image: linear-gradient(to left, #000 calc(100% - 2rem), transparent);
	}
	.seg.fade-l.fade-r {
		mask-image: linear-gradient(
			to right,
			transparent,
			#000 2rem,
			#000 calc(100% - 2rem),
			transparent
		);
	}
	.ind {
		position: absolute;
		left: 0;
		top: 0;
		border-radius: 999px;
		background: var(--seg-on);
		box-shadow:
			0 0 0 1px var(--seg-on-ring),
			0 1px 3px rgba(0, 0, 0, 0.12);
		opacity: 0;
		pointer-events: none;
	}
	.ind.show {
		opacity: 1;
	}
	.animate .ind {
		transition:
			transform 0.32s var(--ease-out),
			width 0.32s var(--ease-out),
			height 0.32s var(--ease-out),
			opacity 0.2s var(--ease);
	}
	button {
		position: relative;
		z-index: 1;
		flex: none;
		border: 0;
		background: transparent;
		color: var(--ink-dim);
		font: inherit;
		font-size: 0.78rem;
		font-weight: 500;
		letter-spacing: 0.01em;
		line-height: 1.2;
		white-space: nowrap;
		padding: 0.42rem 0.9rem;
		border-radius: 999px;
		cursor: pointer;
		transition: color 0.2s var(--ease);
	}
	.sm button {
		font-size: 0.72rem;
		padding: 0.32rem 0.7rem;
	}
	button:hover {
		color: var(--ink-bright);
	}
	button[aria-checked='true'] {
		color: var(--seg-on-ink);
	}
	/* before the page is interactive, the chosen option carries its own highlight */
	.seg:not(.ready) button[aria-checked='true'] {
		background: var(--seg-on);
		box-shadow: 0 0 0 1px var(--seg-on-ring);
	}
	button:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: -2px;
	}
</style>
