<script lang="ts">
	import katex from 'katex';

	let { tex, display = false }: { tex: string; display?: boolean } = $props();
	const render = (t: string) =>
		katex.renderToString(t, { displayMode: display, throwOnError: false });
	const html = $derived(render(tex));

	/** Split display maths at top-level \qquad, so that on a phone the parts stack. */
	function parts(t: string): string[] {
		const out: string[] = [];
		let depth = 0;
		let start = 0;
		for (let i = 0; i < t.length; i++) {
			const c = t[i];
			if (c === '\\' && t.startsWith('\\qquad', i) && !/[a-zA-Z]/.test(t[i + 6] ?? '')) {
				if (depth === 0) {
					out.push(t.slice(start, i));
					start = i + 6;
				}
				i += 5;
			} else if (c === '\\') i++;
			else if (c === '{') depth++;
			else if (c === '}') depth--;
		}
		out.push(t.slice(start));
		return out.map((s) => s.trim()).filter(Boolean);
	}
	const stacked = $derived.by(() => {
		if (!display) return '';
		const p = parts(tex);
		return p.length > 1
			? render(String.raw`\begin{gathered}${p.join(String.raw`\\[2pt]`)}\end{gathered}`)
			: '';
	});
</script>

{#if display}
	<div class="m-display" class:has-stack={!!stacked}>
		<div class="wide-form">{@html html}</div>
		{#if stacked}<div class="stack-form">{@html stacked}</div>{/if}
	</div>
{:else}
	<span class="m-inline">{@html html}</span>
{/if}

<style>
	.m-display {
		overflow-x: auto;
		margin: 1rem 0;
	}
	.stack-form {
		display: none;
	}
	@media (max-width: 600px) {
		.has-stack .wide-form {
			display: none;
		}
		.has-stack .stack-form {
			display: block;
		}
	}
</style>
