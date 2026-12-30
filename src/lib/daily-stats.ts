import type { DailyStats, DailyStatsInput, HistoryPoint } from './weather-types';

/** Calendar date in Pacific/Auckland (YYYY-MM-DD) */
export function dateKeyNZ(d: Date): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Pacific/Auckland',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).format(d);
}

function groupByDay(points: HistoryPoint[]): Map<string, number[]> {
	const m = new Map<string, number[]>();
	for (const p of points) {
		const key = dateKeyNZ(p.timestamp);
		if (!m.has(key)) m.set(key, []);
		m.get(key)!.push(p.value);
	}
	return m;
}

function agg(vals: number[]): { min: number; max: number; mean: number } {
	if (vals.length === 0) {
		return { min: Number.NaN, max: Number.NaN, mean: Number.NaN };
	}
	const min = Math.min(...vals);
	const max = Math.max(...vals);
	const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
	return { min, max, mean };
}

/**
 * Merge per-sensor history into one row per calendar day (NZ).
 * Days with fewer than four samples in any contributing series are marked `sparse`.
 */
export function buildDailyStats(input: DailyStatsInput): DailyStats[] {
	const windPts = input.windHistory ?? [];
	const tMap = groupByDay(input.tempHistory);
	const hMap = groupByDay(input.humidityHistory);
	const pMap = groupByDay(input.pressureHistory);
	const wMap = groupByDay(windPts);
	const allDates = new Set<string>([
		...tMap.keys(),
		...hMap.keys(),
		...pMap.keys(),
		...wMap.keys(),
	]);
	const sorted = [...allDates].sort();
	const out: DailyStats[] = [];
	for (const date of sorted) {
		const t = tMap.get(date) ?? [];
		const h = hMap.get(date) ?? [];
		const pr = pMap.get(date) ?? [];
		const w = wMap.get(date) ?? [];
		const maxCount = Math.max(t.length, h.length, pr.length, w.length, 0);
		const sparse = maxCount > 0 && maxCount < 4;
		const tAgg = agg(t);
		const hAgg = agg(h);
		const pAgg = agg(pr);
		const wAgg = agg(w);
		out.push({
			date,
			tempMin: tAgg.min,
			tempMax: tAgg.max,
			tempMean: tAgg.mean,
			humidityMean: hAgg.mean,
			humidityMax: hAgg.max,
			pressureMin: pAgg.min,
			pressureMax: pAgg.max,
			pressureMean: pAgg.mean,
			windMax: w.length ? Math.max(...w) : Number.NaN,
			windMean: wAgg.mean,
			sparse,
		});
	}
	return out;
}

export type HistoricalSummary = {
	annualTempMin: number;
	annualTempMax: number;
	thisMonthMeanTemp: number | null;
	prevMonthMeanTemp: number | null;
	monthMeanDelta: number | null;
	recordWindMax: number;
	recordWindDate: string | null;
};

function pad2(n: number): string {
	return String(n).padStart(2, '0');
}

/**
 * Summary stats for the historical strip (uses `referenceDate`, e.g. build time, in Pacific/Auckland).
 */
export function summarizeDailyHistory(
	dailyStats: DailyStats[],
	referenceDate: Date,
): HistoricalSummary {
	const validTemps = dailyStats.filter((d) => !Number.isNaN(d.tempMean));
	const annualTempMin =
		validTemps.length > 0
			? Math.min(...validTemps.map((d) => d.tempMin))
			: Number.NaN;
	const annualTempMax =
		validTemps.length > 0
			? Math.max(...validTemps.map((d) => d.tempMax))
			: Number.NaN;

	const parts = new Intl.DateTimeFormat('en', {
		timeZone: 'Pacific/Auckland',
		year: 'numeric',
		month: 'numeric',
	}).formatToParts(referenceDate);
	const year = Number(parts.find((p) => p.type === 'year')?.value ?? 0);
	const month = Number(parts.find((p) => p.type === 'month')?.value ?? 0);
	const thisPrefix = `${year}-${pad2(month)}`;
	const prevMonth = month === 1 ? 12 : month - 1;
	const prevYear = month === 1 ? year - 1 : year;
	const prevPrefix = `${prevYear}-${pad2(prevMonth)}`;

	const meanTemp = (days: DailyStats[]): number | null => {
		const ok = days.filter((d) => !Number.isNaN(d.tempMean));
		if (ok.length === 0) return null;
		return ok.reduce((s, d) => s + d.tempMean, 0) / ok.length;
	};

	const thisMonthMeanTemp = meanTemp(
		dailyStats.filter((d) => d.date.startsWith(thisPrefix)),
	);
	const prevMonthMeanTemp = meanTemp(
		dailyStats.filter((d) => d.date.startsWith(prevPrefix)),
	);
	const monthMeanDelta =
		thisMonthMeanTemp != null && prevMonthMeanTemp != null
			? thisMonthMeanTemp - prevMonthMeanTemp
			: null;

	let recordWindMax = Number.NaN;
	let recordWindDate: string | null = null;
	for (const d of dailyStats) {
		if (!Number.isNaN(d.windMax)) {
			if (Number.isNaN(recordWindMax) || d.windMax > recordWindMax) {
				recordWindMax = d.windMax;
				recordWindDate = d.date;
			}
		}
	}

	return {
		annualTempMin,
		annualTempMax,
		thisMonthMeanTemp,
		prevMonthMeanTemp,
		monthMeanDelta,
		recordWindMax: Number.isNaN(recordWindMax) ? 0 : recordWindMax,
		recordWindDate,
	};
}
