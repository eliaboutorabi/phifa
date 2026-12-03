<script lang="ts">
	import Segmented from '#lib/components/Segmented.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { RefreshIcon } from '#lib/icons.js';
	import { rips } from '#lib/tda/index.js';
	import { presets } from '#lib/clouds.js';
	import { complexCounts, studentCloud, equicorr } from '#lib/tutorial/sim.js';
	import V from '../../../../results/engine_validation.json';

	const names = ['Noisy circle', 'Two loops', 'Three clusters', 'Gaussian noise'];
	let preset = $state('Noisy circle');
	let points = $state<number[][]>(presets['Noisy circle']());
	let eps = $state(0.5);
	const counts = $derived(complexCounts(points, eps));
	function load(name: string) {
		preset = name;
		points = presets[name]();
	}

	// the filtration as small multiples
	const strip = presets['Noisy circle']();
	const scales = [0.25, 0.45, 0.7, 1.4];

	// how big the complex gets, and how long the engine takes, for a cloud like Study 1's
	let seed = $state(1);
	const cloud = $derived(studentCloud(50, equicorr(4, 0.4), 5, seed));
	const timing = $derived(rips(cloud));
	const choose = (n: number, k: number) => {
		let r = 1;
		for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
		return r;
	};
	const fmt = (x: number) => x.toLocaleString('en-US');
</script>

<svelte:head>
	<title>Simplicial complexes · Tutorial · phifa</title>
</svelte:head>

<p>
	A cloud of points has no holes; it is just points. To speak about loops we first connect nearby
	points into a shape made of simple pieces. The pieces are called simplices, and the shape a
	simplicial complex.
</p>

<h2>Simplices and complexes</h2>
<p>
	A <em>0-simplex</em> is a vertex, a <em>1-simplex</em> an edge between two vertices, a
	<em>2-simplex</em>
	a filled triangle on three vertices, a <em>3-simplex</em> a solid tetrahedron, and so on. The
	<em>faces</em> of a simplex are the simplices on subsets of its vertices: the three edges and three
	vertices of a triangle, for instance.
</p>

<Thm label="Definition" name="simplicial complex">
	<p>
		A simplicial complex is a set of simplices that contains every face of each of its simplices. A
		triangle can be in the complex only if its three edges are.
	</p>
</Thm>

<p>
	Which simplices to include is the modelling choice. The paper, like most of the finance
	literature, uses the Vietoris–Rips complex, which needs nothing but the pairwise distances.
</p>

<Thm label="Definition" name="Vietoris–Rips complex">
	<p>
		For a finite cloud <M tex="X" /> and a scale <M tex={String.raw`\varepsilon \ge 0`} />, the
		Vietoris–Rips complex <M tex={String.raw`\mathrm{VR}_\varepsilon(X)`} /> has a <M
			tex="k"
		/>-simplex for every set of <M tex="k+1" /> points whose pairwise distances are all at most <M
			tex={String.raw`\varepsilon`}
		/>.
	</p>
</Thm>

<p>
	Picture a ball of radius <M tex={String.raw`\varepsilon/2`} /> around every point. Two points are joined
	when their balls touch, and three points span a triangle when every two of their balls touch. Because
	only distances enter, the definition works in any dimension and for any distance: on the four index
	returns of Study 1, on the fifteen ranks of Study 2, or on the edge weights of a transaction graph in
	Study 4.
</p>

<Figure n={1}>
	<div class="controls">
		<Segmented
			size="sm"
			options={names}
			value={preset || null}
			onchange={load}
			label="Point cloud"
		/>
	</div>
	<div class="demo">
		<div>
			<PointCloud
				{points}
				{eps}
				editable
				width={360}
				height={330}
				onchange={(p) => (points = p)}
				label="Vietoris–Rips complex of the cloud"
			/>
		</div>
		<div class="side-panel">
			<label class="control">
				Scale ε <span class="val">{eps.toFixed(2)}</span>
				<Slider min={0} max={2} step={0.01} bind:value={eps} />
			</label>
			<div class="readouts">
				<div><span>vertices</span><b>{counts.V}</b></div>
				<div><span>edges</span><b class="teal">{counts.E}</b></div>
				<div><span>triangles</span><b class="gold">{counts.T}</b></div>
				<div><span>components</span><b>{counts.components}</b></div>
			</div>
			<p class="ui faint hint">Drag a point to move it. Hold Shift and click to add one.</p>
		</div>
	</div>
	{#snippet caption()}
		The Rips complex at scale ε: shaded discs are the balls of radius ε/2, lines are edges (pairs
		within ε) and the tinted regions are triangles (triples within ε). Move ε and watch edges, then
		triangles, appear. The counts are exact for the complex you see.
	{/snippet}
</Figure>

<h2>A filtration</h2>
<p>
	As <M tex={String.raw`\varepsilon`} /> grows, simplices are only ever added, never removed: if all pairwise
	distances are at most <M tex={String.raw`\varepsilon`} />, they are at most any larger <M
		tex={String.raw`\varepsilon'`}
	/>. The complexes are nested,
</p>
<M
	display
	tex={String.raw`\mathrm{VR}_{\varepsilon_1}(X) \subseteq \mathrm{VR}_{\varepsilon_2}(X) \subseteq \cdots \qquad (\varepsilon_1 \le \varepsilon_2 \le \cdots),`}
/>
<p>
	and such a nested family is called a <em>filtration</em>. Each simplex has a
	<em>filtration value</em>, the scale at which it enters: the length of an edge, the longest edge
	of a triangle. Chapter 4 follows holes through this whole family at once instead of choosing a
	single scale.
</p>

<Figure n={2}>
	<div class="demo four">
		{#each scales as s (s)}
			<div>
				<PointCloud
					points={strip}
					eps={s}
					width={200}
					height={200}
					label={`Rips complex at ε = ${s}`}
				/>
				<p class="ui faint strip-label">ε = {s}</p>
			</div>
		{/each}
	</div>
	{#snippet caption()}
		One cloud, four scales. At small ε the complex is a scatter of short edges; at intermediate ε
		the edges close a ring around an empty middle, a loop; at large ε triangles fill the middle and
		the loop is gone.
	{/snippet}
</Figure>

<h2>How big does the complex get?</h2>
<p>
	With <M tex="n" /> points there are at most <M tex={String.raw`\binom{n}{2}`} /> edges and <M
		tex={String.raw`\binom{n}{3}`}
	/> triangles. Loops (chapter 3) need only edges and triangles, so for the clouds in the paper the computation
	is small: a 50-day window has at most {fmt(choose(50, 2))} edges and {fmt(choose(50, 3))} triangles,
	and a 41-point neighbourhood of a firm-year in Study 2 at most {fmt(choose(41, 3))} triangles.
</p>

<Figure n={3}>
	<div class="demo one">
		<div class="readouts">
			<div><span>points</span><b>50</b></div>
			<div><span>edges in the filtration</span><b class="teal">{fmt(timing.stats.edges)}</b></div>
			<div><span>triangles visited</span><b class="gold">{fmt(timing.stats.triangles)}</b></div>
			<div><span>H₁ classes</span><b class="rose">{timing.h1.length}</b></div>
			<div><span>time in this browser</span><b>{timing.stats.ms.toFixed(1)} ms</b></div>
		</div>
		<div>
			<button class="btn" onclick={() => (seed += 1)}>
				<Icon icon={RefreshIcon} size={15} />Draw another window
			</button>
		</div>
	</div>
	{#snippet caption()}
		A simulated window like Study 1’s: 50 points in four dimensions, Student-t with five degrees of
		freedom and correlation 0.4. The engine stops at the enclosing radius, past which nothing
		changes, and skips triangles it can prove are not needed, so it visits far fewer than {fmt(
			choose(50, 3)
		)} triangles.
	{/snippet}
</Figure>

<Callout kind="note" title="The engine behind these figures">
	<p>
		Every diagram on this site is computed in your browser by a small TypeScript implementation of
		the algorithm in Ripser. On {V.n_clouds} test clouds (Gaussian, noisy circles, Student-t and correlated
		Gaussian clouds of 10 to 89 points in two to six dimensions) it agrees with ripser.py on all {fmt(
			V.pairs_compared
		)} persistence pairs, to within {V.max_abs_diff.toExponential(0)}, with a median run time of {V.median_ms.toFixed(
			1
		)} ms. The paper’s results are computed with Ripser itself.
	</p>
</Callout>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		Three points have pairwise distances 1, 1 and 1.5. At which scale does the triangle enter the
		Rips complex?
	</summary>
	<p>
		At ε = 1.5. A simplex enters when its longest edge does; the two shorter edges are already
		present from ε = 1.
	</p>
</details>
<details class="check">
	<summary>
		Why is the Rips complex easier to compute than one built from where the balls actually overlap?
	</summary>
	<p>
		It needs only pairwise distances: a set of points spans a simplex exactly when every pair is
		close. Deciding whether three or more balls share a common point (the Čech complex) needs
		geometry beyond the pairwise distances. The price is that the Rips complex can contain triangles
		whose three balls touch pairwise but have no common point.
	</p>
</details>
<details class="check">
	<summary>You add a point to the cloud. Can the number of edges at a fixed ε go down?</summary>
	<p>
		No. The old pairs keep their distances, so every old edge stays; the new point can only add
		edges.
	</p>
</details>

<style>
	.side-panel {
		display: grid;
		gap: 1rem;
		align-content: start;
	}
	.hint {
		font-size: 0.74rem;
		margin: 0;
	}
	.demo.four {
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.8rem;
	}
	.strip-label {
		text-align: center;
		font-size: 0.75rem;
		margin: 0.2rem 0 0;
	}
	@media (max-width: 640px) {
		.demo.four {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
