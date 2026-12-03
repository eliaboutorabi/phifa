<script lang="ts">
	/**
	 * A range input in the site's style: a hairline track that fills with gold up to the thumb.
	 * It is a native <input type="range"> underneath (with its own track made transparent), so
	 * keyboard, touch and screen readers work as usual. Sliders with only a few positions show a
	 * dot for each one.
	 *
	 * `oninput` fires on every move; `onchange` when the thumb is released (or a key is pressed),
	 * for work too heavy to repeat while dragging.
	 */
	interface Props {
		value: number;
		min?: number;
		max?: number;
		step?: number | 'any';
		label?: string;
		/** show a dot for every position (default: when there are at most 12) */
		ticks?: boolean | null;
		disabled?: boolean;
		oninput?: (v: number) => void;
		onchange?: (v: number) => void;
	}
	let {
		value = $bindable(),
		min = 0,
		max = 1,
		step = 0.01,
		label,
		ticks = null,
		disabled = false,
		oninput,
		onchange
	}: Props = $props();

	const p = $derived(max > min ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0);
	const positions = $derived.by(() => {
		if (step === 'any' || !(step > 0) || ticks === false) return [];
		const n = Math.round((max - min) / step);
		if (n < 1 || (ticks !== true && n > 12)) return [];
		return Array.from({ length: n + 1 }, (_, i) => i / n);
	});
</script>

<span class="slider" class:disabled style:--p={p}>
	<span class="rail" aria-hidden="true">
		<span class="fill"></span>
		{#each positions as f, i (i)}
			<i class:on={f <= p + 1e-9} style:--f={f}></i>
		{/each}
	</span>
	<input
		type="range"
		{min}
		{max}
		{step}
		{disabled}
		aria-label={label}
		bind:value
		oninput={() => oninput?.(value)}
		onchange={() => onchange?.(value)}
	/>
</span>

<style>
	.slider {
		--thumb-size: 15px;
		position: relative;
		display: block;
		width: 100%;
	}
	.rail {
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 3px;
		margin-top: -1.5px;
		border-radius: 3px;
		background: var(--track);
		pointer-events: none;
	}
	.fill {
		position: absolute;
		left: 0;
		top: 0;
		bottom: 0;
		width: calc(var(--thumb-size) / 2 + var(--p) * (100% - var(--thumb-size)));
		border-radius: 3px;
		background: var(--track-fill);
	}
	.rail i {
		position: absolute;
		top: 50%;
		left: calc(var(--thumb-size) / 2 + var(--f) * (100% - var(--thumb-size)));
		width: 5px;
		height: 5px;
		margin: -2.5px 0 0 -2.5px;
		border-radius: 50%;
		background: var(--bg-0);
		box-shadow: 0 0 0 1.25px var(--line-strong);
		transition:
			background 0.18s var(--ease),
			box-shadow 0.18s var(--ease);
	}
	.rail i.on {
		background: var(--gold);
		box-shadow: 0 0 0 1.25px var(--gold);
	}
	.slider input {
		position: relative;
	}
	.slider input::-webkit-slider-runnable-track {
		background: transparent;
	}
	.slider input::-moz-range-track {
		background: transparent;
	}
	.slider input::-moz-range-progress {
		background: transparent;
	}
	.disabled {
		opacity: 0.45;
	}
</style>
