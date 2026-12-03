/**
 * A full-frame canvas that redraws on every frame, for marks too many for SVG (thousands of firms,
 * thousands of edges). It draws at the device pixel ratio, so a 4K render (--scale=2) stays sharp.
 */
import React, { useLayoutEffect, useRef } from 'react';

export const CanvasLayer: React.FC<{ draw: (ctx: CanvasRenderingContext2D) => void; style?: React.CSSProperties }> = ({ draw, style }) => {
	const ref = useRef<HTMLCanvasElement>(null);
	const dpr = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
	useLayoutEffect(() => {
		const c = ref.current;
		const ctx = c?.getContext('2d');
		if (!c || !ctx) return;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, 1920, 1080);
		draw(ctx);
	});
	return <canvas ref={ref} width={1920 * dpr} height={1080 * dpr} style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, pointerEvents: 'none', ...style }} />;
};

/** '#rrggbb' or 'rgb(r, g, b)' to 'rgba(r, g, b, a)' */
export function rgba(hex: string, a: number): string {
	if (hex.startsWith('rgb')) {
		const [r, g, b] = hex.match(/[\d.]+/g)!.map(Number);
		return `rgba(${r}, ${g}, ${b}, ${a})`;
	}
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}
