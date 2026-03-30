import type { HaStateObject, HistoryPoint, SensorReading } from './ha-types';
import { getFixtureCurrent, getFixtureHistory } from './fixtures';

function useFixtures(): boolean {
	if (import.meta.env.USE_FIXTURES === 'true') return true;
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
 * Current sensor value from Home Assistant, or fixtures when `USE_FIXTURES=true`
 * or credentials are missing.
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
