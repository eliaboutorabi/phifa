<script lang="ts">
	import Segmented from '#lib/components/Segmented.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import LinePlot from '#lib/components/tutorial/LinePlot.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import { rips } from '#lib/tda/index.js';
	import { presets } from '#lib/clouds.js';
	import { complexCounts, betti } from '#lib/tutorial/sim.js';

	// ---- a square with a diagonal ---------------------------------------------------------
	let fillA = $state(false);
	let fillB = $state(false);
	const sq = { V: 4, E: 5 };
	const sqRank = $derived(sq.E - sq.V + 1);
	const sqBeta = $derived(sqRank - (fillA ? 1 : 0) - (fillB ? 1 : 0));

	// ---- Betti numbers of a Rips complex ---------------------------------------------------
	const names = ['Noisy circle', 'Two loops', 'Figure eight', 'Three clusters'];
	let preset = $state('Two loops');
	let points = $state<number[][]>(presets['Two loops']());
	let eps = $state(0.7);
	const dgm = $derived(rips(points));
	const counts = $derived(complexCounts(points, eps));
	const b0 = $derived(betti(dgm.h0, eps, true));
	const b1 = $derived(betti(dgm.h1, eps));
	const top = $derived(
		Math.max(
			0.5,
			...dgm.h1.map((p) => p.death),
			...dgm.h0.filter((p) => Number.isFinite(p.death)).map((p) => p.death)
		) * 1.1
	);
	const grid = $derived(Array.from({ length: 160 }, (_, i) => (i / 159) * top));
	const curves = $derived([
		{
			pts: grid.map((t) => [t, betti(dgm.h0, t, true)] as [number, number]),
			color: 'var(--teal)',
			label: 'β₀  components',
			step: true
		},
		{
			pts: grid.map((t) => [t, betti(dgm.h1, t)] as [number, number]),
			color: 'var(--rose)',
			label: 'β₁  loops',
			step: true,
			width: 2
		}
	]);
	function load(name: string) {
		preset = name;
		points = presets[name]();
	}
</script>

<svelte:head>
	<title>Components and loops · Tutorial · phifa</title>
</svelte:head>

<p>
	Homology turns a shape into numbers. In degree 0 it counts connected pieces; in degree 1 it counts
	independent loops that are not filled in. These two counts, the Betti numbers <M
		tex={String.raw`\beta_0`}
	/> and <M tex={String.raw`\beta_1`} />, are all the paper uses.
</p>

<h2>Counting pieces and loops</h2>
<Thm label="Definition" name="Betti numbers">
	<p>
		For a simplicial complex <M tex="K" />, <M tex={String.raw`\beta_0(K)`} /> is the number of its connected
		components and <M tex={String.raw`\beta_1(K)`} /> the number of independent loops of edges that do
		not bound a union of triangles in <M tex="K" />.
	</p>
</Thm>

<p>
	“Independent” needs a little algebra. Write a loop as the set of its edges, and add two loops by
	taking every edge that is in exactly one of them (coefficients modulo 2). Going around both halves
	of a figure eight and adding gives the outer loop, so the three loops of a figure eight are not
	independent: only two are. <M tex={String.raw`\beta_1`} /> is the number of loops you need so that every
	other loop is a sum of them, after discarding loops that triangles fill.
</p>

<h2>Graphs first: the cycle rank</h2>
<p>
	Forget triangles for a moment and look at the edges alone, a graph. A tree on <M tex="|V|" /> vertices
	has <M tex="|V| - 1" /> edges and no loop; each further edge closes exactly one new independent loop.
	Summed over the components, the number of independent loops of a graph is its <em>cycle rank</em>,
</p>
<M display tex={String.raw`\beta_1(\text{graph}) = |E| - |V| + c,`} />
<p>
	where <M tex="c" /> is the number of components. Study 4 uses exactly this number for the neighbourhood
	of a Bitcoin transaction.
</p>

<h2>Triangles fill loops</h2>
<p>
	In a complex, a triangle’s boundary is a loop of three edges, and that loop no longer counts: it
	is filled. A loop that is a sum of triangle boundaries is filled too. So the loops of the complex
	are those of its graph minus those the triangles account for,
</p>
<M
	display
	tex={String.raw`\beta_1(K) = \big(|E| - |V| + c\big) - \operatorname{rank} \partial_2,`}
/>
<p>
	where <M tex={String.raw`\operatorname{rank}\partial_2`} /> counts how many independent loops the triangles’
	boundaries span. Try it on the smallest example.
</p>

<Figure n={1}>
	<div class="demo">
		<svg
			viewBox="0 0 240 200"
			class="sq"
			role="img"
			aria-label="A square with one diagonal and two optional triangles"
		>
			<polygon
				points="40,30 200,30 40,170"
				fill={fillA ? 'var(--teal-soft)' : 'none'}
				stroke="none"
			/>
			<polygon
				points="200,30 200,170 40,170"
				fill={fillB ? 'var(--teal-soft)' : 'none'}
				stroke="none"
			/>
			{#each [[40, 30, 200, 30], [200, 30, 200, 170], [200, 170, 40, 170], [40, 170, 40, 30], [200, 30, 40, 170]] as [a, b, c, d], k (k)}
				<line x1={a} y1={b} x2={c} y2={d} stroke="var(--ink-dim)" stroke-width="1.6" />
			{/each}
			{#each [[40, 30], [200, 30], [200, 170], [40, 170]] as [a, b], k (k)}
				<circle cx={a} cy={b} r="5" fill="var(--cloud-point)" />
			{/each}
			<text x="85" y="80" class="lbl">A</text>
			<text x="150" y="130" class="lbl">B</text>
		</svg>
		<div class="side">
			<div class="btns">
				<button class="btn toggle" aria-pressed={fillA} onclick={() => (fillA = !fillA)}>
					Fill triangle A
				</button>
				<button class="btn toggle" aria-pressed={fillB} onclick={() => (fillB = !fillB)}>
					Fill triangle B
				</button>
			</div>
			<div class="readouts">
				<div><span>|V|, |E|, c</span><b>4, 5, 1</b></div>
				<div><span>cycle rank</span><b class="teal">{sqRank}</b></div>
				<div><span>filled</span><b class="gold">{sqRank - sqBeta}</b></div>
				<div><span>β₁</span><b class="rose">{sqBeta}</b></div>
			</div>
		</div>
	</div>
	{#snippet caption()}
		A square with one diagonal has 4 vertices, 5 edges and 1 component, so its graph has 5 − 4 + 1 =
		2 independent loops (the two triangles’ outlines; the outer square is their sum). Each filled
		triangle removes one. With both filled, β₁ = 0 even though the graph has two loops.
	{/snippet}
</Figure>

<h2>Betti numbers of a Rips complex</h2>
<p>
	Now apply this at every scale of a Rips filtration. For each <M tex={String.raw`\varepsilon`} /> you
	can count the components and loops of <M tex={String.raw`\mathrm{VR}_\varepsilon(X)`} />, and the
	curves <M tex={String.raw`\varepsilon \mapsto \beta_0`} /> and <M
		tex={String.raw`\varepsilon \mapsto \beta_1`}
	/> are called <em>Betti curves</em>.
</p>

<Figure n={2} wide>
	<div class="controls">
		<Segmented
			size="sm"
			options={names}
			value={preset || null}
			onchange={load}
			label="Point cloud"
		/>
		<label class="control">
			Scale ε <span class="val">{eps.toFixed(2)}</span>
			<Slider min={0} max={top} step={0.005} bind:value={eps} />
		</label>
	</div>
	<div class="demo">
		<div>
			<PointCloud
				{points}
				{eps}
				editable
				width={360}
				height={320}
				onchange={(p) => (points = p)}
				label="Rips complex"
			/>
		</div>
		<div class="side">
			<LinePlot
				series={curves}
				cursor={eps}
				xDomain={[0, top]}
				yDomain={[0, Math.min(points.length, 12)]}
				xLabel="scale ε"
				yLabel="Betti number"
				height={230}
				label="Betti curves"
			/>
			<div class="readouts">
				<div><span>|V| · |E| · c</span><b>{counts.V} · {counts.E} · {counts.components}</b></div>
				<div><span>cycle rank</span><b class="teal">{counts.cycleRank}</b></div>
				<div><span>filled by triangles</span><b class="gold">{counts.cycleRank - b1}</b></div>
				<div><span>β₀ · β₁</span><b class="rose">{b0} · {b1}</b></div>
			</div>
		</div>
	</div>
	{#snippet caption()}
		Left: the complex at the chosen scale. Right: its Betti curves, with the cursor at ε (the β₀
		curve is cut at 12). The readouts check the identity of this chapter: the graph of the complex
		has a large cycle rank, almost all of it filled by triangles, and what is left is β₁. With “Two
		loops”, find the range of ε where β₁ = 2.
	{/snippet}
</Figure>

<Callout kind="key" title="What to take away">
	<p>
		A graph’s loops and a complex’s loops are different numbers. Study 4 measures both for the
		neighbourhood of a transaction: the cycle rank of the graph, and the persistent loops of its
		flag complex, which are what remains after triangles fill the rest (chapter 10).
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		A connected graph has 10 vertices and 14 edges. How many independent loops does it have?
	</summary>
	<p>14 − 10 + 1 = 5.</p>
</details>
<details class="check">
	<summary>Why does β₀ of a Rips complex never go up as ε grows?</summary>
	<p>
		Growing ε only adds edges and triangles. An edge either joins two components into one or lies
		within a component; it never splits one. Triangles do not change components at all.
	</p>
</details>
<details class="check">
	<summary>Can β₁ of a Rips complex go up and then down again as ε grows?</summary>
	<p>
		Yes, and that is the typical pattern: edges close loops (β₁ rises), and later triangles fill
		them (β₁ falls). The next chapter records exactly when each loop is born and when it dies.
	</p>
</details>

<style>
	.sq {
		width: 100%;
		max-width: 280px;
		height: auto;
		justify-self: center;
	}
	.lbl {
		font-family: var(--font-ui);
		font-size: 14px;
		fill: var(--ink-faint);
	}
	.side {
		display: grid;
		gap: 0.9rem;
		align-content: start;
	}
</style>
