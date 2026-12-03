<script lang="ts">
	/**
	 * The Study 5 playground's payment graph: ordinary accounts and transfers, and a laundering
	 * ring drawn as arcs round its centre. Transfers are coloured by one detector: a ring transfer
	 * it flags is solid rose, one it misses dashed; an ordinary transfer it flags (a false alarm)
	 * takes the detector's colour. The layout box is fixed (the economy is laid out in it), so
	 * strokes and dots are divided by the display scale to keep their size in pixels.
	 */
	import type { Detector, Scene, Transfer } from '#lib/aml/world.js';

	interface Props {
		scene: Scene;
		detector: Detector;
		width: number;
		height: number;
		colour: string;
		hovered?: number | null;
	}
	let { scene, detector, width, height, colour, hovered = $bindable(null) }: Props = $props();

	let cw = $state(0);
	const k = $derived(cw > 0 ? cw / width : 1);

	const pos = (i: number) => scene.accounts[i];

	// ordinary transfers between the same two accounts in both directions are bowed apart
	const pairDir = $derived.by(() => {
		const n = scene.accounts.length;
		const s = new Set(scene.transfers.map((t) => t.s * n + t.d));
		return { has: (a: number, b: number) => s.has(a * n + b) };
	});

	interface Drawn {
		i: number;
		d: string;
		ring: boolean;
		flag: boolean;
		arrow: string | null;
		mx: number;
		my: number;
	}

	function geometry(t: Transfer, i: number, ring: boolean): Drawn {
		const A = pos(t.s),
			B = pos(t.d);
		const dx = B.x - A.x,
			dy = B.y - A.y;
		const len = Math.hypot(dx, dy) || 1;
		let nx = -dy / len,
			ny = dx / len;
		let bow = 0;
		if (ring) {
			// bow outward from the ring's centre
			const [cx, cy] = scene.centre;
			const mx0 = (A.x + B.x) / 2 - cx,
				my0 = (A.y + B.y) / 2 - cy;
			if (nx * mx0 + ny * my0 < 0) {
				nx = -nx;
				ny = -ny;
			}
			bow = Math.min(0.16 * len, 18);
		} else if (pairDir.has(t.d, t.s)) bow = Math.min(0.14 * len, 9);
		const cx = (A.x + B.x) / 2 + nx * bow,
			cy = (A.y + B.y) / 2 + ny * bow;
		const d = bow
			? `M${A.x.toFixed(1)},${A.y.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${B.x.toFixed(1)},${B.y.toFixed(1)}`
			: `M${A.x.toFixed(1)},${A.y.toFixed(1)}L${B.x.toFixed(1)},${B.y.toFixed(1)}`;
		// point and tangent at u = 0.56 of the quadratic, for the arrowhead
		const u = 0.56;
		const px = (1 - u) ** 2 * A.x + 2 * (1 - u) * u * cx + u * u * B.x;
		const py = (1 - u) ** 2 * A.y + 2 * (1 - u) * u * cy + u * u * B.y;
		const tx = 2 * (1 - u) * (cx - A.x) + 2 * u * (B.x - cx);
		const ty = 2 * (1 - u) * (cy - A.y) + 2 * u * (B.y - cy);
		const tl = Math.hypot(tx, ty) || 1;
		const ux = tx / tl,
			uy = ty / tl;
		const s = (ring ? 5.2 : 4) / k;
		const arrow = `M${(px + ux * s).toFixed(1)},${(py + uy * s).toFixed(1)}L${(px - ux * s * 0.6 + uy * s * 0.62).toFixed(1)},${(py - uy * s * 0.6 - ux * s * 0.62).toFixed(1)}L${(px - ux * s * 0.6 - uy * s * 0.62).toFixed(1)},${(py - uy * s * 0.6 + ux * s * 0.62).toFixed(1)}Z`;
		return { i, d, ring, flag: scene.flags[detector][i] === 1, arrow, mx: px, my: py };
	}

	const drawn = $derived(scene.transfers.map((t, i) => geometry(t, i, scene.ring[i] === 1)));
	const ordinary = $derived(drawn.filter((e) => !e.ring));
	const ring = $derived(drawn.filter((e) => e.ring));
	const member = $derived(new Set(scene.members));
</script>

<div class="rg" bind:clientWidth={cw}>
	<svg
		viewBox="0 0 {width} {height}"
		role="img"
		aria-label="Payment graph with a planted laundering ring"
		onpointerleave={() => (hovered = null)}
	>
		<g class="ord">
			{#each ordinary as e (e.i)}
				<path
					d={e.d}
					class:flag={e.flag}
					style:stroke={e.flag ? colour : undefined}
					stroke-width={(e.flag ? 1.35 : 0.8) / k}
				/>
				{#if e.flag}
					<path d={e.arrow} class="arrow" style:fill={colour} />
				{/if}
			{/each}
		</g>
		<g class="ring">
			{#each ring as e (e.i)}
				<path
					d={e.d}
					class:miss={!e.flag}
					stroke-width={(e.flag ? 2.1 : 1.5) / k}
					stroke-dasharray={e.flag ? undefined : `${4.5 / k} ${3.5 / k}`}
				/>
				<path d={e.arrow} class="arrow rose" class:miss={!e.flag} />
			{/each}
		</g>
		{#if hovered != null && drawn[hovered]}
			<path d={drawn[hovered].d} class="hl" stroke-width={5 / k} />
		{/if}
		<g class="nodes">
			{#each scene.accounts as a, i (i)}
				{#if a.kind === 'mule'}
					<circle cx={a.x} cy={a.y} r={3.4 / k} class="mule" stroke-width={1.4 / k} />
				{:else if member.has(i)}
					<circle cx={a.x} cy={a.y} r={4.3 / k} class="member" stroke-width={1.2 / k} />
				{:else if a.kind === 'person'}
					<circle cx={a.x} cy={a.y} r={2.5 / k} class="person" />
				{:else}
					<circle
						cx={a.x}
						cy={a.y}
						r={(a.kind === 'supplier' ? 5 : 4) / k}
						class="firm"
						stroke-width={1 / k}
					/>
				{/if}
			{/each}
		</g>
		<g class="hit">
			{#each drawn as e (e.i)}
				<path
					d={e.d}
					stroke-width={9 / k}
					role="presentation"
					onpointerenter={() => (hovered = e.i)}
				/>
			{/each}
		</g>
	</svg>
</div>

<style>
	.rg {
		position: relative;
		width: 100%;
	}
	svg {
		display: block;
		width: 100%;
		height: auto;
		overflow: visible;
		touch-action: manipulation;
	}
	path {
		fill: none;
		stroke-linecap: round;
	}
	.ord path {
		stroke: var(--graph-edge);
	}
	.ord path.flag {
		opacity: 0.95;
	}
	.arrow {
		stroke: none;
	}
	.ord .arrow {
		opacity: 0.95;
	}
	.ring path {
		stroke: var(--rose);
	}
	.ring path.miss {
		opacity: 0.6;
	}
	.ring .arrow.rose {
		fill: var(--rose);
		stroke: none;
	}
	.ring .arrow.miss {
		opacity: 0.6;
	}
	.hl {
		stroke: var(--gold-bright);
		opacity: 0.35;
		pointer-events: none;
	}
	.person {
		fill: var(--ink-faint);
	}
	.firm {
		fill: var(--bg-1);
		stroke: var(--ink-dim);
	}
	.member {
		fill: var(--rose);
		stroke: var(--bg-0);
	}
	.mule {
		fill: var(--bg-0);
		stroke: var(--rose);
	}
	.hit path {
		stroke: transparent;
		pointer-events: stroke;
		cursor: crosshair;
	}
</style>
