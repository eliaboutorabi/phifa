<script lang="ts">
	import Segmented from '#lib/components/Segmented.svelte';
	import Slider from '#lib/components/Slider.svelte';
	import M from '#lib/components/M.svelte';
	import PointCloud from '#lib/components/PointCloud.svelte';
	import Barcode from '#lib/components/Barcode.svelte';
	import PersistenceDiagram from '#lib/components/PersistenceDiagram.svelte';
	import Figure from '#lib/components/doc/Figure.svelte';
	import Callout from '#lib/components/doc/Callout.svelte';
	import Thm from '#lib/components/doc/Thm.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { ShuffleIcon } from '#lib/icons.js';
	import { rips, maxPersistence, rng, gaussian, type Pair } from '#lib/tda/index.js';
	import { presets, circle, noise } from '#lib/clouds.js';
	import { bottleneck } from '#lib/tutorial/sim.js';

	// ---- reading a barcode -------------------------------------------------------------------
	const names = ['Noisy circle', 'Two loops', 'Figure eight', 'Gaussian noise'];
	let preset = $state('Noisy circle');
	let points = $state<number[][]>(presets['Noisy circle']());
	let eps = $state(0.6);
	let selected = $state<Pair | null>(null);
	const dgm = $derived(rips(points));
	const top = $derived(
		Math.max(
			0.3,
			...dgm.h1.map((p) => p.death),
			...dgm.h0.filter((p) => Number.isFinite(p.death)).map((p) => p.death)
		) * 1.08
	);
	function load(name: string) {
		preset = name;
		points = presets[name]();
		selected = null;
	}

	// ---- stability -------------------------------------------------------------------------
	const base = circle(22, 1, 0.05, 8);
	let delta = $state(0.06);
	let seed = $state(1);
	const moved = $derived.by(() => {
		const u = rng(seed * 7919);
		return base.map(([x, y]) => {
			const a = 2 * Math.PI * u();
			const r = delta * Math.sqrt(u());
			return [x + r * Math.cos(a), y + r * Math.sin(a)];
		});
	});
	const d0 = rips(base);
	const d1 = $derived(rips(moved));
	const dB = $derived(bottleneck(d0.h1, d1.h1));
	const dB0 = $derived(bottleneck(d0.h0, d1.h0));

	// ---- noise always has bars -------------------------------------------------------------
	const noiseSamples = [21, 22, 23].map((s) => {
		const X = noise(50, s);
		const d = rips(X);
		return { X, d, longest: maxPersistence(d.h1) };
	});
	void gaussian;
</script>

<svelte:head>
	<title>Persistence · Tutorial · phifa</title>
</svelte:head>

<p>
	Chapter 3 counted loops at one scale. But which scale? A loop that exists only for a narrow range
	of ε is probably an accident of sampling; a loop that survives a wide range is a feature of the
	shape. Persistent homology keeps every scale and records, for each component and each loop, when
	it appears and when it disappears.
</p>

<h2>Births and deaths</h2>
<p>
	Follow the filtration of chapter 2 as ε grows. A loop is <em>born</em> at the scale <M tex="b" /> of
	the edge that closes it, and <em>dies</em> at the scale <M tex="d" /> where triangles fill it in. A
	component is born at 0 (every point is its own component) and dies when an edge merges it into another;
	by convention the younger of the two dies, and one component lives forever. For a Rips filtration the
	finite <M tex="H_0" /> deaths are exactly the edge lengths of a minimum spanning tree.
</p>

<Thm label="Definition" name="persistence diagram and barcode">
	<p>
		The <em>persistence diagram</em>
		<M tex={String.raw`\mathrm{Dgm}_k(X) = \{(b_i, d_i)\}`} /> is the multiset of birth–death pairs of
		the classes in degree <M tex="k" />. Drawn as points above the diagonal it is a diagram; drawn
		as horizontal intervals <M tex="[b_i, d_i)" /> it is a <em>barcode</em>. The
		<em>persistence</em>
		or lifetime of a class is <M tex="d_i - b_i" />.
	</p>
</Thm>

<p>
	The paper writes <M tex="H_0" /> for components and <M tex="H_1" /> for loops. On this site <M
		tex="H_0"
	/> is drawn in teal and <M tex="H_1" /> in rose. Select a point in the diagram to see the edge that
	created that loop.
</p>

<Figure n={1} wide>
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
	<div class="demo three">
		<div>
			<p class="pane-title">Complex at ε</p>
			<PointCloud
				{points}
				{eps}
				editable
				width={300}
				height={300}
				highlight={selected?.edge ?? null}
				onchange={(p) => {
					points = p;
					selected = null;
				}}
				label="Rips complex"
			/>
		</div>
		<div>
			<p class="pane-title">Barcode</p>
			<Barcode h0={dgm.h0} h1={dgm.h1} {eps} max={top} width={300} title="" />
		</div>
		<div>
			<p class="pane-title">Diagram</p>
			<PersistenceDiagram
				h0={dgm.h0}
				h1={dgm.h1}
				{eps}
				max={top}
				size={290}
				{selected}
				onselect={(p) => (selected = p)}
				title=""
			/>
		</div>
	</div>
	{#snippet caption()}
		The same filtration three ways. The barcode has one bar per class (teal: components, rose:
		loops); the gold line is ε, and the bars it crosses are the Betti numbers of chapter 3. In the
		diagram each class is a point (birth, death); the shaded region holds the classes alive at ε. A
		noisy circle gives one long rose bar, far above the diagonal; Gaussian noise gives only short
		ones.
	{/snippet}
</Figure>

<h2>Long bars and short bars</h2>
<p>
	Long bars are robust features; short bars are what noise produces. A finite sample of any
	distribution, even one with no holes at all, has small loops between nearby points at some scale,
	and they die almost as soon as they are born. The three clouds below are pure Gaussian noise.
</p>

<Figure n={2}>
	<div class="demo three">
		{#each noiseSamples as s, k (k)}
			<div>
				<PointCloud
					points={s.X}
					eps={0.45}
					width={220}
					height={200}
					showBalls={false}
					label="Gaussian noise"
				/>
				<Barcode h1={s.d.h1} width={220} title="" />
				<p class="ui faint mini">{s.d.h1.length} loops · longest {s.longest.toFixed(2)}</p>
			</div>
		{/each}
	</div>
	{#snippet caption()}
		Fifty Gaussian points, three draws. Each has several H₁ bars (only loops are shown). None of
		them is long, but none of the diagrams is empty either: any summary of the diagram is positive
		for noise too.
	{/snippet}
</Figure>

<Callout kind="warn" title="This is why the paper needs null models">
	<p>
		Because noise always has bars, a positive summary means nothing on its own. The question is
		always whether a diagram has more, or longer, bars than a cloud without the structure of
		interest would have. Chapter 6 builds such clouds.
	</p>
</Callout>

<h2>Stability</h2>
<p>
	Persistence would be useless if a small change in the data could change the diagram a lot. It
	cannot. Measure the distance between two diagrams by the <em>bottleneck distance</em>
	<M tex={String.raw`d_B`} />: match the points of one diagram to those of the other, or to the
	diagonal, so that the largest move is as small as possible.
</p>

<Thm label="Theorem" name="stability; Cohen-Steiner, Edelsbrunner and Harer; Chazal et al.">
	<p>
		If every point of a cloud moves by at most <M tex={String.raw`\delta`} />, every pairwise
		distance changes by at most <M tex={String.raw`2\delta`} />, and the Rips diagrams in every
		degree satisfy <M
			tex={String.raw`d_B\big(\mathrm{Dgm}(X), \mathrm{Dgm}(Y)\big) \le 2\delta`}
		/>.
	</p>
</Thm>

<Figure n={3}>
	<div class="demo">
		<div>
			<PointCloud
				points={moved}
				eps={0}
				showBalls={false}
				showSimplices={false}
				width={320}
				height={300}
				domain={[-1.5, 1.5, -1.5, 1.5]}
				label="A perturbed circle"
			/>
		</div>
		<div class="side">
			<PersistenceDiagram
				h1={d1.h1}
				ghost={d0.h1}
				ghostLabel="before"
				max={2.1}
				size={260}
				title=""
			/>
		</div>
	</div>
	<div class="controls">
		<label class="control">
			Largest move δ <span class="val">{delta.toFixed(3)}</span>
			<Slider min={0} max={0.3} step={0.005} bind:value={delta} />
		</label>
		<button class="btn" onclick={() => (seed += 1)}>
			<Icon icon={ShuffleIcon} size={15} />New directions
		</button>
	</div>
	<div class="readouts">
		<div><span>bound 2δ</span><b class="gold">{(2 * delta).toFixed(3)}</b></div>
		<div><span>bottleneck, H₁</span><b class="rose">{dB.toFixed(3)}</b></div>
		<div><span>bottleneck, H₀</span><b class="teal">{dB0.toFixed(3)}</b></div>
	</div>
	{#snippet caption()}
		Every point of a sampled circle moves by at most δ in a random direction. Right: the H₁ diagram
		of the moved cloud, with the original faint behind it. The bottleneck distances, computed
		exactly, never exceed 2δ, and are usually much smaller.
	{/snippet}
</Figure>

<p>
	Stability is what makes diagrams a sensible thing to compute on noisy financial data. It also says
	what diagrams cannot do: two clouds whose distances are similar have similar diagrams, so a
	summary of the diagram can only see differences that already show up in the distances.
</p>

<h2>Check yourself</h2>
<details class="check">
	<summary>
		A barcode has an H₁ bar [0.4, 0.5) and another [0.3, 1.2). Which one would you call a feature?
	</summary>
	<p>
		The second: it persists for 0.9, against 0.1 for the first. Short bars near the diagonal are
		typical of noise.
	</p>
</details>
<details class="check">
	<summary>
		In a Rips filtration of n points, how many finite H₀ bars are there, and where do they start?
	</summary>
	<p>
		n − 1, one for each edge of a minimum spanning tree, and all start at 0. The remaining component
		never dies and is usually dropped.
	</p>
</details>
<details class="check">
	<summary>You multiply every point by 2. What happens to the diagram?</summary>
	<p>
		Every birth and every death doubles, because every distance doubles. The diagram is stretched
		away from the origin; its shape is unchanged. This is the scaling behind chapter 5.
	</p>
</details>

<style>
	.side {
		display: grid;
		place-items: center;
	}
	.mini {
		font-size: 0.74rem;
		text-align: center;
		margin: 0.2rem 0 0;
	}
</style>
