<script lang="ts">
	/**
	 * Share of a ring's transfers that each detector flags, by the length of the ring: the live
	 * sweep of the Study 5 playground and the paper's positive control use the same chart. Drawn
	 * at its measured width, so labels keep their size on a phone.
	 */
	interface Series {
		k: string;
		t: string;
		c: string;
		dash?: boolean;
		w?: number;
	}
	interface Props {
		rows: readonly { L: number }[];
		series: readonly Series[];
		/** ring length to mark (the playground's current ring) */
		mark?: number | null;
		/** x range */
		lo?: number;
		hi?: number;
		stale?: boolean;
		height?: number;
		label: string;
	}
	let {
		rows,
		series,
		mark = null,
		lo = 2,
		hi = 12,
		stale = false,
		height = 170,
		label
	}: Props = $props();

	let cw = $state(0);
	const W = $derived(cw > 0 ? cw : 560);
	const mg = { l: 34, r: 10, t: 10, b: 26 };
	const sx = (L: number) => mg.l + ((L - lo) / (hi - lo)) * (W - mg.l - mg.r);
	const sy = (v: number) => mg.t + (1 - v) * (height - mg.t - mg.b);
	const xt = $derived(
		Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(
			(L) => W > 420 || L % 2 === 0 || L === lo
		)
	);
	const val = (r: { L: number }, k: string) => (r as unknown as Record<string, number>)[k];
	const path = (k: string) =>
		rows
			.filter((r) => Number.isFinite(val(r, k)))
			.map((r, i) => `${i ? 'L' : 'M'}${sx(r.L).toFixed(1)},${sy(val(r, k)).toFixed(1)}`)
			.join('');
	const at = $derived(mark == null ? null : rows.find((r) => r.L === mark));
</script>

<div class="dc" class:stale bind:clientWidth={cw}>
	<svg viewBox="0 0 {W} {height}" width={W} {height} role="img" aria-label={label}>
		{#each [0, 0.25, 0.5, 0.75, 1] as v (v)}
			<line x1={mg.l} x2={W - mg.r} y1={sy(v)} y2={sy(v)} class="grid" />
			<text x={mg.l - 6} y={sy(v) + 3} text-anchor="end" class="num">{v}</text>
		{/each}
		{#each xt as L (L)}
			<text x={sx(L)} y={height - 9} text-anchor="middle" class="num">{L}</text>
		{/each}
		<!-- exact cycles are enumerated up to five transfers -->
		<line x1={sx(5.5)} x2={sx(5.5)} y1={mg.t} y2={height - mg.b} class="cap" />
		{#if mark != null}
			<line x1={sx(mark)} x2={sx(mark)} y1={mg.t - 4} y2={height - mg.b} class="mark" />
		{/if}
		{#each series as s (s.k)}
			<path
				d={path(s.k)}
				fill="none"
				stroke={s.c}
				stroke-width={s.w ?? 1.6}
				stroke-dasharray={s.dash ? '3 4' : undefined}
				stroke-linejoin="round"
				stroke-linecap="round"
			/>
			{#each rows as r (r.L)}
				{#if Number.isFinite(val(r, s.k))}
					<circle cx={sx(r.L)} cy={sy(val(r, s.k))} r="2" fill={s.c} />
				{/if}
			{/each}
		{/each}
		{#if at}
			{#each series as s (s.k)}
				<circle
					cx={sx(at.L)}
					cy={sy(val(at, s.k))}
					r="4.2"
					fill="var(--bg-0)"
					stroke={s.c}
					stroke-width="1.6"
				/>
			{/each}
		{/if}
	</svg>
	<div class="key ui">
		{#each series as s (s.k)}
			<span><i style:color={s.c} class:dash={s.dash}></i>{s.t}</span>
		{/each}
	</div>
</div>

<style>
	.dc {
		width: 100%;
		min-width: 0;
		transition: opacity 0.25s var(--ease);
	}
	.dc.stale {
		opacity: 0.55;
	}
	svg {
		display: block;
		overflow: visible;
		max-width: 100%;
		height: auto;
	}
	.grid {
		stroke: var(--line-faint);
	}
	.cap {
		stroke: var(--ink-ghost);
		stroke-dasharray: 2 3;
	}
	.mark {
		stroke: var(--gold);
		stroke-width: 1;
		opacity: 0.7;
	}
	.num {
		font-family: var(--font-ui);
		font-size: 9.5px;
		fill: var(--ink-faint);
		font-variant-numeric: tabular-nums;
	}
	.key {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.3rem 1rem;
		margin-top: 0.35rem;
		font-size: 0.72rem;
		color: var(--ink-faint);
	}
	.key span {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}
	.key i {
		width: 14px;
		height: 2px;
		border-radius: 1px;
		background: currentColor;
	}
	.key i.dash {
		border-radius: 0;
		background: linear-gradient(90deg, currentColor 60%, transparent 60%) 0 0 / 5px 2px repeat-x;
	}
</style>
