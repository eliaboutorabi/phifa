<script lang="ts">
	/**
	 * A 2-D view of a point cloud and its Vietoris–Rips complex at scale ε.
	 * Draws ε/2-balls, edges (pairs within ε) and triangles (triples within ε).
	 * Points can be dragged when `editable` is set. Coordinates are laid out in a width × height
	 * box, but the canvas is drawn at its displayed size, so dots and lines keep their pixel
	 * weight when the box is shown smaller (on a phone).
	 */
	import { onMount } from 'svelte';
	import { theme } from '#lib/theme.svelte.js';

	interface Props {
		points: number[][];
		eps: number;
		width?: number;
		height?: number;
		editable?: boolean;
		showBalls?: boolean;
		showSimplices?: boolean;
		highlight?: [number, number] | null;
		colors?: (string | null)[];
		domain?: [number, number, number, number] | null; // xmin, xmax, ymin, ymax
		onchange?: (pts: number[][]) => void;
		label?: string;
	}
	let {
		points,
		eps,
		width = 420,
		height = 420,
		editable = false,
		showBalls = true,
		showSimplices = true,
		highlight = null,
		colors = [],
		domain = null,
		onchange,
		label = 'Point cloud'
	}: Props = $props();

	let canvas: HTMLCanvasElement;
	let dragging = -1;
	let dpr = $state(1);
	let cssW = $state(0);
	// displayed size over layout size: strokes and dots are divided by it to stay true to pixels
	const k = $derived(cssW > 0 ? cssW / width : 1);

	// while a point is dragged the view holds still, so the cloud does not slide under the pointer
	let frozen = $state<[number, number, number, number] | null>(null);
	const bounds = $derived.by(() => {
		if (domain) return domain;
		if (frozen) return frozen;
		let x0 = Infinity,
			x1 = -Infinity,
			y0 = Infinity,
			y1 = -Infinity;
		for (const p of points) {
			x0 = Math.min(x0, p[0]);
			x1 = Math.max(x1, p[0]);
			y0 = Math.min(y0, p[1]);
			y1 = Math.max(y1, p[1]);
		}
		const pad = 0.12 * Math.max(x1 - x0, y1 - y0, 1e-9);
		return [x0 - pad, x1 + pad, y0 - pad, y1 + pad] as [number, number, number, number];
	});

	// equal aspect: one unit is the same length across and up, and the cloud is centred in the box
	const scale = $derived(
		Math.min(width / (bounds[1] - bounds[0]), height / (bounds[3] - bounds[2]))
	);
	const ox = $derived((width - (bounds[1] - bounds[0]) * scale) / 2);
	const oy = $derived((height - (bounds[3] - bounds[2]) * scale) / 2);
	const sx = (x: number) => (x - bounds[0]) * scale + ox;
	const sy = (y: number) => height - ((y - bounds[2]) * scale + oy);
	const ix = (px: number) => (px - ox) / scale + bounds[0];
	const iy = (py: number) => (height - py - oy) / scale + bounds[2];

	function draw() {
		if (!canvas) return;
		const ctx = canvas.getContext('2d')!;
		const pal = theme.palette;
		ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0);
		ctx.clearRect(0, 0, width, height);
		const n = points.length;
		const r = (eps / 2) * scale;
		if (showBalls && r > 0.5) {
			ctx.fillStyle = pal['cloud-ball'] || 'rgba(216,178,110,0.07)';
			ctx.strokeStyle = pal['cloud-ball-edge'] || 'rgba(216,178,110,0.22)';
			ctx.lineWidth = 0.8 / k;
			for (const p of points) {
				ctx.beginPath();
				ctx.arc(sx(p[0]), sy(p[1]), r, 0, 2 * Math.PI);
				ctx.fill();
				ctx.stroke();
			}
		}
		if (showSimplices) {
			const d = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
			const adj: boolean[][] = Array.from({ length: n }, () => new Array(n).fill(false));
			for (let i = 0; i < n; i++)
				for (let j = i + 1; j < n; j++)
					if (d(points[i], points[j]) <= eps) adj[i][j] = adj[j][i] = true;
			if (n <= 160) {
				ctx.fillStyle = pal['cloud-simplex'] || 'rgba(95,214,207,0.10)';
				for (let i = 0; i < n; i++)
					for (let j = i + 1; j < n; j++) {
						if (!adj[i][j]) continue;
						for (let k = j + 1; k < n; k++) {
							if (!adj[i][k] || !adj[j][k]) continue;
							ctx.beginPath();
							ctx.moveTo(sx(points[i][0]), sy(points[i][1]));
							ctx.lineTo(sx(points[j][0]), sy(points[j][1]));
							ctx.lineTo(sx(points[k][0]), sy(points[k][1]));
							ctx.closePath();
							ctx.fill();
						}
					}
			}
			ctx.strokeStyle = pal['cloud-edge'] || 'rgba(95,214,207,0.55)';
			ctx.lineWidth = 1 / k;
			ctx.beginPath();
			for (let i = 0; i < n; i++)
				for (let j = i + 1; j < n; j++)
					if (adj[i][j]) {
						ctx.moveTo(sx(points[i][0]), sy(points[i][1]));
						ctx.lineTo(sx(points[j][0]), sy(points[j][1]));
					}
			ctx.stroke();
		}
		if (highlight) {
			const [a, b] = highlight;
			if (points[a] && points[b]) {
				ctx.strokeStyle = pal.rose || '#f28db6';
				ctx.lineWidth = 3 / k;
				ctx.beginPath();
				ctx.moveTo(sx(points[a][0]), sy(points[a][1]));
				ctx.lineTo(sx(points[b][0]), sy(points[b][1]));
				ctx.stroke();
			}
		}
		for (let i = 0; i < n; i++) {
			const p = points[i];
			ctx.beginPath();
			ctx.arc(sx(p[0]), sy(p[1]), (editable ? 4.2 : 3) / k, 0, 2 * Math.PI);
			ctx.fillStyle = colors[i] ?? (pal['cloud-point'] || '#f4d79c');
			ctx.shadowColor = pal['cloud-glow'] || 'rgba(242,205,135,0.6)';
			ctx.shadowBlur = 6;
			ctx.fill();
			ctx.shadowBlur = 0;
		}
	}

	$effect(() => {
		// redraw whenever inputs change
		void [
			points,
			eps,
			width,
			height,
			showBalls,
			showSimplices,
			highlight,
			colors,
			bounds,
			k,
			dpr,
			theme.palette
		];
		draw();
	});

	onMount(() => {
		dpr = window.devicePixelRatio || 1;
		const ro = new ResizeObserver(() => (cssW = canvas.clientWidth));
		ro.observe(canvas);
		cssW = canvas.clientWidth;
		draw();
		return () => ro.disconnect();
	});

	function pos(e: PointerEvent) {
		const rect = canvas.getBoundingClientRect();
		return [
			((e.clientX - rect.left) / rect.width) * width,
			((e.clientY - rect.top) / rect.height) * height
		];
	}
	function down(e: PointerEvent) {
		if (!editable) return;
		const [px, py] = pos(e);
		let best = -1,
			bd = (16 / k) ** 2;
		points.forEach((p, i) => {
			const dd = (sx(p[0]) - px) ** 2 + (sy(p[1]) - py) ** 2;
			if (dd < bd) {
				bd = dd;
				best = i;
			}
		});
		if (best >= 0) {
			dragging = best;
			frozen = bounds;
			canvas.setPointerCapture(e.pointerId);
		} else if (e.shiftKey || e.altKey) {
			onchange?.([...points, [ix(px), iy(py)]]);
		}
	}
	function move(e: PointerEvent) {
		if (dragging < 0) return;
		const [px, py] = pos(e);
		const next = points.map((p, i) => (i === dragging ? [ix(px), iy(py)] : p));
		onchange?.(next);
	}
	function up() {
		dragging = -1;
		frozen = null;
	}
</script>

<!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
<canvas
	bind:this={canvas}
	width={Math.round(width * k * dpr)}
	height={Math.round(height * k * dpr)}
	style:width="100%"
	style:max-width="{width}px"
	style:aspect-ratio="{width} / {height}"
	style:cursor={editable ? 'grab' : 'default'}
	style:touch-action={editable ? 'none' : 'auto'}
	role="img"
	aria-label={label}
	onpointerdown={down}
	onpointermove={move}
	onpointerup={up}
	onpointercancel={up}
></canvas>
