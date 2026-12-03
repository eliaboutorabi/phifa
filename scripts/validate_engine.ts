import { readFileSync } from 'node:fs';
import { rips } from '../src/lib/tda/index.ts';

interface Case { points: number[][]; h0: number[]; h1: [number, number][] }
const cases: Case[] = JSON.parse(readFileSync(process.argv[2], 'utf8'));
let maxDiff = 0, countMismatch = 0, pairs = 0;
const ms: number[] = [];
for (const c of cases) {
	const d = rips(c.points);
	ms.push(d.stats.ms);
	const h0 = d.h0.filter((p) => Number.isFinite(p.death)).map((p) => p.death).sort((a, b) => a - b);
	const h1 = d.h1.filter((p) => Number.isFinite(p.death) && p.death > p.birth).map((p) => [p.birth, p.death]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	if (h0.length !== c.h0.length || h1.length !== c.h1.length) { countMismatch++; continue; }
	h0.forEach((v, i) => (maxDiff = Math.max(maxDiff, Math.abs(v - c.h0[i]))));
	h1.forEach((p, i) => (maxDiff = Math.max(maxDiff, Math.abs(p[0] - c.h1[i][0]), Math.abs(p[1] - c.h1[i][1]))));
	pairs += h0.length + h1.length;
}
ms.sort((a, b) => a - b);
console.log(JSON.stringify({ max_abs_diff: maxDiff, count_mismatches: countMismatch, pairs_compared: pairs, median_ms: ms[Math.floor(ms.length / 2)], max_ms: ms[ms.length - 1] }));
