<script lang="ts">
	/**
	 * A YouTube video behind a click-to-load poster. Nothing is requested from YouTube until the
	 * reader presses play: the poster is our own image, and the player then loads from
	 * youtube-nocookie.com (privacy-enhanced mode).
	 *
	 * `play(t)` starts the video at t seconds (chapter links call it). Once the player has answered
	 * the handshake of YouTube's iframe API, seeking goes through postMessage and `time` follows
	 * playback; before that, or if the player never answers, the player is reloaded at t.
	 */
	import { onMount, tick } from 'svelte';
	import Icon from '#lib/components/Icon.svelte';
	import { PlayIcon } from '#lib/icons.js';

	interface Props {
		/** YouTube video id */
		id: string;
		/** accessible title of the player */
		title: string;
		/** the poster, 16:9: a srcset of widths and a fallback */
		poster: { srcset: string; src: string };
		sizes?: string;
		/** running time shown on the poster, in minutes */
		minutes?: number;
		/** current playback time in seconds; −1 before the reader presses play */
		time?: number;
	}
	let {
		id,
		title,
		poster,
		sizes = '(max-width: 900px) 100vw, 48rem',
		minutes,
		time = $bindable(-1)
	}: Props = $props();

	const HOST = 'https://www.youtube-nocookie.com';
	let src = $state<string | null>(null);
	let frame = $state<HTMLIFrameElement>();
	let ready = false;
	let handshake: ReturnType<typeof setInterval> | undefined;

	function url(start: number) {
		const p: Record<string, string> = {
			autoplay: '1',
			rel: '0',
			playsinline: '1',
			color: 'white',
			iv_load_policy: '3',
			enablejsapi: '1',
			origin: location.origin
		};
		if (start > 0) p.start = String(Math.floor(start));
		const q = Object.entries(p).map(([k, v]) => `${k}=${encodeURIComponent(v)}`);
		return `${HOST}/embed/${id}?${q.join('&')}`;
	}

	function post(msg: Record<string, unknown>) {
		frame?.contentWindow?.postMessage(JSON.stringify({ ...msg, id: 1, channel: 'widget' }), HOST);
	}

	export async function play(t = 0) {
		time = t;
		if (src && ready) {
			post({ event: 'command', func: 'seekTo', args: [t, true] });
			post({ event: 'command', func: 'playVideo', args: [] });
			return;
		}
		const first = !src;
		ready = false;
		src = url(t);
		if (first) {
			await tick();
			frame?.focus();
		}
	}

	// ask the player to report its state, as YouTube's iframe API does, until it answers
	function onload() {
		clearInterval(handshake);
		let n = 0;
		const hello = () => {
			if (ready || ++n > 40) return clearInterval(handshake);
			post({ event: 'listening' });
		};
		hello();
		handshake = setInterval(hello, 250);
	}

	onMount(() => {
		const onmessage = (e: MessageEvent) => {
			if (e.origin !== HOST || !frame || e.source !== frame.contentWindow) return;
			let d: unknown;
			try {
				d = typeof e.data === 'string' ? (JSON.parse(e.data) as unknown) : e.data;
			} catch {
				return;
			}
			if (!d || typeof d !== 'object') return;
			ready = true;
			const t = (d as { info?: { currentTime?: unknown } }).info?.currentTime;
			if (typeof t === 'number' && Number.isFinite(t)) time = t;
		};
		addEventListener('message', onmessage);
		return () => {
			removeEventListener('message', onmessage);
			clearInterval(handshake);
		};
	});
</script>

<div class="video">
	{#if src}
		<iframe
			bind:this={frame}
			{src}
			{title}
			allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
			referrerpolicy="strict-origin-when-cross-origin"
			allowfullscreen
			{onload}
		></iframe>
	{:else}
		<button
			class="poster"
			type="button"
			onclick={() => play(0)}
			aria-label="Play the video: {title}"
		>
			<img
				srcset={poster.srcset}
				{sizes}
				src={poster.src}
				alt=""
				width="1280"
				height="720"
				loading="lazy"
				decoding="async"
			/>
			<span class="scrim"></span>
			<span class="cue">
				<span class="disc"><Icon icon={PlayIcon} size={24} strokeWidth={1.5} /></span>
				<span class="cue-text">
					<span class="cue-title">Play the video</span>
					{#if minutes}<span class="cue-meta">{minutes} min · narrated</span>{/if}
				</span>
			</span>
		</button>
	{/if}
</div>

<style>
	.video {
		position: relative;
		aspect-ratio: 16 / 9;
		border-radius: var(--radius-sm);
		overflow: hidden;
		background: var(--media-bg);
		container-type: inline-size;
		box-shadow:
			0 0 0 1px var(--line),
			var(--shadow-soft);
		isolation: isolate;
	}
	iframe {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border: 0;
	}
	.poster {
		all: unset;
		position: absolute;
		inset: 0;
		cursor: pointer;
		display: block;
	}
	.poster:focus-visible {
		outline: 2px solid var(--media-gold);
		outline-offset: -4px;
		border-radius: var(--radius-sm);
	}
	img {
		display: block;
		width: 100%;
		height: 100%;
	}
	img {
		object-fit: cover;
		transition: transform 1.2s var(--ease-out);
	}
	.poster:hover img {
		transform: scale(1.015);
	}
	.scrim {
		position: absolute;
		inset: 0;
		background: linear-gradient(90deg, var(--media-scrim), transparent 60%);
		pointer-events: none;
	}
	.cue {
		position: absolute;
		left: 7%;
		top: 50%;
		transform: translateY(-50%);
		display: flex;
		align-items: center;
		gap: clamp(0.7rem, 0.4rem + 1vw, 1.1rem);
		color: var(--media-ink);
	}
	.disc {
		display: grid;
		place-items: center;
		width: clamp(2.8rem, 2.2rem + 2.4vw, 4.2rem);
		aspect-ratio: 1;
		border-radius: 50%;
		color: var(--media-gold);
		border: 1px solid var(--media-gold-line);
		background: var(--media-glass);
		box-shadow: 0 0 0 0.45rem var(--media-halo);
		backdrop-filter: blur(4px);
		transition:
			background 0.3s var(--ease),
			color 0.3s var(--ease),
			box-shadow 0.4s var(--ease),
			transform 0.4s var(--ease-out);
	}
	/* the play triangle sits a little right of centre, as optical centring asks */
	.disc :global(.ico) {
		transform: translateX(6%);
	}
	.poster:hover .disc,
	.poster:focus-visible .disc {
		background: var(--media-gold);
		color: var(--media-bg);
		box-shadow: 0 0 0 0.7rem var(--media-halo);
		transform: scale(1.04);
	}
	.cue-text {
		display: grid;
		gap: 0.15rem;
	}
	.cue-title {
		font-family: var(--font-elegant);
		font-weight: 600;
		font-size: clamp(1.1rem, 0.85rem + 1.1vw, 1.65rem);
		line-height: 1.1;
		color: var(--media-ink);
	}
	.cue-meta {
		font-family: var(--font-ui);
		font-size: clamp(0.62rem, 0.58rem + 0.15vw, 0.7rem);
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--media-ink-dim);
	}
	/* on a narrow player the label goes under the button, clear of the scale in the poster */
	@container (max-width: 34rem) {
		.cue {
			flex-direction: column;
			align-items: flex-start;
			gap: 0.55rem;
		}
		.cue-meta {
			display: none;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		img,
		.disc {
			transition: none;
		}
		.poster:hover img {
			transform: none;
		}
	}
</style>
