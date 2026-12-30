/**
 * Build-time SVG path helpers for historical daily charts (detail page).
 */

import type { DailyStats } from './weather-types';

export const HIST_CHART_W = 400;
export const HIST_CHART_H = 80;

/** Per-point hover data for the SVG tip groups. */
export type TipPoint = {
	x: number;
	y: number;
	hitX: number;
	hitW: number;
	/** Primary label line, e.g. "23 Jan" */
	line1: string;
	/** Secondary label line, e.g. "18.3 °C (13–22)" */
	line2: string;
};

/** Max tip points per chart — keeps hit areas ≥ ~8 px wide on 400 px canvas. */
const MAX_TIPS = 50;

/**
 * Build thinned tip data from a set of SVG focus points and formatted labels.
 * Each tip owns the horizontal space between neighbouring tips (Voronoi slice).
 */
function buildTips(
	focusPts: Pt[],
	line1s: string[],
	line2s: string[],
): TipPoint[] {
	const n = focusPts.length;
	if (n === 0) return [];

	const indices: number[] = [];
	if (n <= MAX_TIPS) {
		for (let i = 0; i < n; i++) indices.push(i);
	} else {
		const seen = new Set<number>();
		for (let k = 0; k < MAX_TIPS; k++) {
			const idx = Math.round((k * (n - 1)) / (MAX_TIPS - 1));
			if (!seen.has(idx)) {
				seen.add(idx);
				indices.push(idx);
			}
		}
	}

	return indices.map((idx, k) => {
		const pt = focusPts[idx];
		const prevX =
			k === 0 ? 0 : (focusPts[indices[k - 1]].x + pt.x) / 2;
		const nextX =
			k === indices.length - 1
				? HIST_CHART_W
				: (pt.x + focusPts[indices[k + 1]].x) / 2;
		return {
			x: pt.x,
			y: pt.y,
			hitX: prevX,
			hitW: nextX - prevX,
			line1: line1s[idx],
			line2: line2s[idx],
		};
	});
}

const PAD_Y = 4;
const PAD_X = 0;

export type Pt = { x: number; y: number };

export function sliceLastDays(
	stats: DailyStats[],
	maxDays: number,
): DailyStats[] {
	if (stats.length === 0) return [];
	if (maxDays >= stats.length) return [...stats];
	return stats.slice(-maxDays);
}

function innerW(): number {
	return HIST_CHART_W - PAD_X * 2;
}

function innerH(): number {
	return HIST_CHART_H - PAD_Y * 2;
}

export function toX(i: number, n: number): number {
	if (n <= 1) return PAD_X + innerW() / 2;
	return PAD_X + (i / (n - 1)) * innerW();
}

export function scaleY(v: number, yMin: number, yMax: number): number {
	const r = yMax - yMin || 1;
	return PAD_Y + innerH() - ((v - yMin) / r) * innerH();
}

export function smoothLinePath(pts: Pt[]): string {
	if (pts.length === 0) return '';
	if (pts.length === 1) {
		return `M ${pts[0].x} ${pts[0].y} L ${pts[0].x + 0.01} ${pts[0].y}`;
	}
	let d = `M ${pts[0].x} ${pts[0].y}`;
	for (let i = 0; i < pts.length - 1; i++) {
		const p0 = pts[Math.max(0, i - 1)];
		const p1 = pts[i];
		const p2 = pts[i + 1];
		const p3 = pts[Math.min(pts.length - 1, i + 2)];
		const c1x = p1.x + (p2.x - p0.x) / 6;
		const c1y = p1.y + (p2.y - p0.y) / 6;
		const c2x = p2.x - (p3.x - p1.x) / 6;
		const c2y = p2.y - (p3.y - p1.y) / 6;
		d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
	}
	return d;
}

function linearPath(pts: Pt[]): string {
	if (pts.length === 0) return '';
	let d = `M ${pts[0].x} ${pts[0].y}`;
	for (let i = 1; i < pts.length; i++) {
		d += ` L ${pts[i].x} ${pts[i].y}`;
	}
	return d;
}

export type TempBandResult = {
	bandD: string;
	meanD: string;
	rangeLabel: string;
	hasData: boolean;
	tips: TipPoint[];
};

export function buildTempBand(daily: DailyStats[], unit = ''): TempBandResult {
	const rows = daily.filter(
		(d) =>
			!Number.isNaN(d.tempMin) &&
			!Number.isNaN(d.tempMax) &&
			!Number.isNaN(d.tempMean),
	);
	if (rows.length === 0) {
		return { bandD: '', meanD: '', rangeLabel: '—', hasData: false, tips: [] };
	}
	let yMin = Math.min(...rows.map((r) => r.tempMin));
	let yMax = Math.max(...rows.map((r) => r.tempMax));
	const pad = (yMax - yMin) * 0.08 || 0.5;
	yMin -= pad;
	yMax += pad;
	const n = rows.length;
	const maxPts: Pt[] = rows.map((r, i) => ({
		x: toX(i, n),
		y: scaleY(r.tempMax, yMin, yMax),
	}));
	const minPts: Pt[] = rows.map((r, i) => ({
		x: toX(i, n),
		y: scaleY(r.tempMin, yMin, yMax),
	}));
	const meanPts: Pt[] = rows.map((r, i) => ({
		x: toX(i, n),
		y: scaleY(r.tempMean, yMin, yMax),
	}));

	let bandD = linearPath(maxPts);
	for (let i = minPts.length - 1; i >= 0; i--) {
		bandD += ` L ${minPts[i].x} ${minPts[i].y}`;
	}
	bandD += ' Z';
	const meanD = smoothLinePath(meanPts);
	const dataMin = Math.min(...rows.map((r) => r.tempMin));
	const dataMax = Math.max(...rows.map((r) => r.tempMax));
	const rangeLabel = `${dataMin.toFixed(1)} – ${dataMax.toFixed(1)}`;

	const line1s = rows.map((r) => formatDateShort(r.date));
	const line2s = rows.map(
		(r) =>
			`${r.tempMean.toFixed(1)}${unit} (${r.tempMin.toFixed(0)}–${r.tempMax.toFixed(0)})`,
	);
	const tips = buildTips(meanPts, line1s, line2s);

	return { bandD, meanD, rangeLabel, hasData: true, tips };
}

export type LineAreaResult = {
	lineD: string;
	fillD: string;
	rangeLabel: string;
	hasData: boolean;
	tips: TipPoint[];
};

export function buildLineArea(
	daily: DailyStats[],
	pick: (d: DailyStats) => number,
	unit = '',
): LineAreaResult {
	const rows = daily.filter((d) => !Number.isNaN(pick(d)));
	if (rows.length === 0) {
		return { lineD: '', fillD: '', rangeLabel: '—', hasData: false, tips: [] };
	}
	const vals = rows.map(pick);
	let yMin = Math.min(...vals);
	let yMax = Math.max(...vals);
	const pad = (yMax - yMin) * 0.06 || 0.5;
	yMin -= pad;
	yMax += pad;
	const n = rows.length;
	const pts: Pt[] = rows.map((r, i) => ({
		x: toX(i, n),
		y: scaleY(pick(r), yMin, yMax),
	}));
	const lineD = smoothLinePath(pts);
	const last = pts[pts.length - 1];
	const first = pts[0];
	const fillD = `${lineD} L ${last.x} ${HIST_CHART_H} L ${first.x} ${HIST_CHART_H} Z`;
	const dataMin = Math.min(...vals);
	const dataMax = Math.max(...vals);
	const rangeLabel = `${dataMin.toFixed(1)} – ${dataMax.toFixed(1)}`;

	const line1s = rows.map((r) => formatDateShort(r.date));
	const line2s = rows.map(
		(r) => `${pick(r).toFixed(1)}${unit ? ` ${unit}` : ''}`,
	);
	const tips = buildTips(pts, line1s, line2s);

	return { lineD, fillD, rangeLabel, hasData: true, tips };
}

export function rollingMeanWindMax(
	daily: DailyStats[],
	window: number,
): number[] {
	return daily.map((_, i) => {
		const start = Math.max(0, i - window + 1);
		const slice = daily
			.slice(start, i + 1)
			.map((d) => d.windMax)
			.filter((v) => !Number.isNaN(v));
		if (slice.length === 0) return Number.NaN;
		return slice.reduce((a, b) => a + b, 0) / slice.length;
	});
}

export type WindChartResult = {
	barRects: { x: number; y: number; w: number; h: number; sparse: boolean }[];
	meanD: string;
	rangeLabel: string;
	hasData: boolean;
	tips: TipPoint[];
};

export function buildWindBars(daily: DailyStats[], unit = ''): WindChartResult {
	const rows = daily.filter((d) => !Number.isNaN(d.windMax));
	if (rows.length === 0) {
		return { barRects: [], meanD: '', rangeLabel: '—', hasData: false, tips: [] };
	}
	const maxW = Math.max(...rows.map((r) => r.windMax));
	const yMax = maxW * 1.08 || 1;
	const n = rows.length;
	const barGap = 0.15;
	const barW = (innerW() / Math.max(n, 1)) * (1 - barGap);
	const barRects = rows.map((r, i) => {
		const cx = toX(i, n);
		const w = Math.max(1, barW);
		const x = cx - w / 2;
		const h = (r.windMax / yMax) * innerH();
		const y = PAD_Y + innerH() - h;
		return { x, y, w, h, sparse: r.sparse };
	});
	const means = rollingMeanWindMax(rows, 7);
	const meanLinePts: Pt[] = [];
	for (let i = 0; i < rows.length; i++) {
		const v = means[i];
		if (Number.isNaN(v)) continue;
		meanLinePts.push({ x: toX(i, n), y: scaleY(v, 0, yMax) });
	}
	const meanD =
		meanLinePts.length >= 2
			? smoothLinePath(meanLinePts)
			: meanLinePts.length === 1
				? `M ${meanLinePts[0].x} ${meanLinePts[0].y}`
				: '';
	const rangeLabel = `0 – ${maxW.toFixed(0)}`;

	const focusPts: Pt[] = barRects.map((b) => ({ x: b.x + b.w / 2, y: b.y }));
	const line1s = rows.map((r) => formatDateShort(r.date));
	const line2s = rows.map(
		(r) => `${r.windMax.toFixed(0)}${unit ? ` ${unit}` : ''}`,
	);
	const tips = buildTips(focusPts, line1s, line2s);

	return { barRects, meanD, rangeLabel, hasData: true, tips };
}

export function formatDateShort(isoDate: string): string {
	const [y, m, day] = isoDate.split('-').map(Number);
	const d = new Date(Date.UTC(y, m - 1, day));
	return d.toLocaleDateString('en-NZ', {
		day: 'numeric',
		month: 'short',
		timeZone: 'UTC',
	});
}

export type AxisTick = { x: number; text: string };

export function xAxisTicks(dates: string[]): AxisTick[] {
	if (dates.length === 0) return [];
	const fracs = [0, 0.25, 0.5, 0.75, 1];
	const n = dates.length;
	return fracs.map((frac) => {
		const i = Math.round(frac * (n - 1));
		return { x: toX(i, n), text: formatDateShort(dates[i]) };
	});
}
