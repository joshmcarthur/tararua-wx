import type {
	DailyStats,
	DailyStatsInput,
	HaStateObject,
	HistoryPoint,
	SensorReading,
} from './ha-types';
import { getFixtureCurrent, getFixtureHistory } from './fixtures';

function useFixtures(): boolean {
	const url = import.meta.env.HASS_URL?.trim();
	const token = import.meta.env.HASS_TOKEN?.trim();
	return !url || !token;
}

function hassBaseUrl(): string {
	const raw = import.meta.env.HASS_URL?.trim();
	if (!raw) throw new Error('HASS_URL is not set');
	return raw.replace(/\/$/, '');
}

function hassHeaders(): HeadersInit {
	const token = import.meta.env.HASS_TOKEN?.trim();
	if (!token) throw new Error('HASS_TOKEN is not set');
	return {
		Authorization: `Bearer ${token}`,
		'Content-Type': 'application/json',
	};
}

/** Placeholder when a node has no entity for a metric (e.g. optional wind) */
export function absentSensorReading(): SensorReading {
	const now = new Date();
	return { value: Number.NaN, unit: '', lastUpdated: now };
}

export function parseHaStateObject(row: HaStateObject): SensorReading {
	const value = Number.parseFloat(row.state);
	if (Number.isNaN(value)) {
		throw new Error(`Non-numeric state for ${row.entity_id}: ${row.state}`);
	}
	const unit =
		typeof row.attributes?.unit_of_measurement === 'string'
			? row.attributes.unit_of_measurement
			: '';
	return {
		value,
		unit,
		lastUpdated: new Date(row.last_updated),
	};
}

function historyToPoints(rows: HaStateObject[]): HistoryPoint[] {
	return rows
		.map((row) => {
			const value = Number.parseFloat(row.state);
			if (Number.isNaN(value)) return null;
			return {
				value,
				timestamp: new Date(row.last_changed),
			};
		})
		.filter((p): p is HistoryPoint => p !== null);
}

/**
 * Current sensor value from Home Assistant, or fixtures when credentials are missing
 */
export async function getCurrentState(entityId: string): Promise<SensorReading> {
	if (useFixtures()) {
		return parseHaStateObject(getFixtureCurrent(entityId));
	}

	const url = `${hassBaseUrl()}/api/states/${encodeURIComponent(entityId)}`;
	const res = await fetch(url, { headers: hassHeaders() });
	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new Error(`HA states ${res.status} for ${entityId}: ${body}`);
	}
	const data = (await res.json()) as HaStateObject;
	return parseHaStateObject(data);
}

/**
 * State history for charts. Uses `GET /api/history/period/<start>` with
 * `filter_entity_id` and `end_time` (Home Assistant REST API).
 */
export async function getHistory(
	entityId: string,
	hours: number,
): Promise<HistoryPoint[]> {
	if (useFixtures()) {
		return historyToPoints(getFixtureHistory(entityId, hours));
	}

	const end = new Date();
	const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
	const params = new URLSearchParams({
		filter_entity_id: entityId,
		end_time: end.toISOString(),
	});
	const url = `${hassBaseUrl()}/api/history/period/${start.toISOString()}?${params}`;
	const res = await fetch(url, { headers: hassHeaders() });
	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new Error(`HA history ${res.status} for ${entityId}: ${body}`);
	}
	const raw = (await res.json()) as HaStateObject[][];
	// One inner array per entity when filter_entity_id is used
	const series = Array.isArray(raw[0]) ? raw[0] : [];
	return historyToPoints(series);
}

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
