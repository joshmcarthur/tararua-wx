import type {
	HistoryPoint,
	MeshMessage,
	SensorReading,
} from './weather-types';
import { isLiveNode, nodes } from '../nodes.config.ts';
import type { LiveWeatherNode, NodeFields } from '../nodes.config.ts';
import { getFixtureMessages } from './fixtures.ts';

const HOUR_MS = 60 * 60 * 1000;
const YEAR_MS = 8760 * HOUR_MS;

const UNITS: Record<keyof NodeFields, string> = {
	temperature: '°C',
	humidity: '%',
	pressure: 'hPa',
	windSpeed: 'km/h',
};

export type Beacon = {
	timestamp: Date;
	values: Record<string, number>;
};

/**
 * Parse a beacon such as `seq=1271 T=11.1 H=86 P=866 UV=0.0 V=4.04`.
 * Returns null for any message without a `seq`, such as chat on the same channel.
 */
export function parseBeacon(text: string): Record<string, number> | null {
	const values: Record<string, number> = {};
	for (const token of text.trim().split(/\s+/)) {
		const match = /^([A-Za-z]+)=(-?\d+(?:\.\d+)?)$/.exec(token);
		if (match) values[match[1]] = Number(match[2]);
	}
	return 'seq' in values ? values : null;
}

/** Group beacons by node name, oldest first, without repeats of the same transmission */
export function groupBeacons(messages: MeshMessage[]): Map<string, Beacon[]> {
	const byNode = new Map<string, Beacon[]>();
	for (const m of [...messages].sort((a, b) => a.createdAt - b.createdAt)) {
		const values = parseBeacon(m.text);
		if (!m.fromName || !values) continue;
		const beacons = byNode.get(m.fromName) ?? [];
		// `seq` can restart, so compare only with the previous beacon
		if (beacons.at(-1)?.values.seq === values.seq) continue;
		beacons.push({ timestamp: new Date(m.createdAt), values });
		byNode.set(m.fromName, beacons);
	}
	return byNode;
}

/** The last year of messages on the beacon channel, or fixtures when credentials are missing */
async function fetchMessages(meshNodes: string[]): Promise<MeshMessage[]> {
	const baseUrl = import.meta.env.MESHMONITOR_URL?.trim().replace(/\/$/, '');
	const token = import.meta.env.MESHMONITOR_TOKEN?.trim();
	if (!baseUrl || !token) return getFixtureMessages(meshNodes);

	const source = import.meta.env.MESHMONITOR_SOURCE?.trim() || 'default';
	const params = new URLSearchParams({
		channel: import.meta.env.MESHMONITOR_CHANNEL?.trim() || '1',
		since: String(Date.now() - YEAR_MS),
		// The endpoint has no paging and returns only 100 rows by default
		limit: '1000000',
	});
	const res = await fetch(
		`${baseUrl}/api/v1/sources/${encodeURIComponent(source)}/messages?${params}`,
		{
			headers: { Authorization: `Bearer ${token}` },
			signal: AbortSignal.timeout(60_000),
		},
	);
	if (!res.ok) {
		const body = await res.text().catch(() => '');
		throw new Error(`MeshMonitor messages ${res.status}: ${body}`);
	}
	const { data } = (await res.json()) as { data: MeshMessage[] };
	return data;
}

/** Fetched once and shared by every page in the build */
let beaconsByNode: Promise<Map<string, Beacon[]>> | undefined;

async function loadBeacons(): Promise<Map<string, Beacon[]>> {
	const mapped = nodes.filter(isLiveNode).map((n) => n.meshNode);
	const byNode = groupBeacons(await fetchMessages(mapped));
	const unmapped = [...byNode.keys()].filter((name) => !mapped.includes(name));
	if (unmapped.length > 0) {
		console.log(`[meshmonitor] Ignored nodes not in nodes.config.ts: ${unmapped.join(', ')}`);
	}
	return byNode;
}

/** Values of one metric since the node was deployed. Empty when the node has no such sensor. */
async function metricPoints(
	node: LiveWeatherNode,
	metric: keyof NodeFields,
): Promise<HistoryPoint[]> {
	const field = node.fields[metric];
	if (!field) return [];
	beaconsByNode ??= loadBeacons();
	const beacons = (await beaconsByNode).get(node.meshNode) ?? [];
	const deployedAt = new Date(node.deployedAt);
	return beacons
		.filter((b) => b.timestamp >= deployedAt && field in b.values)
		.map((b) => ({ value: b.values[field], timestamp: b.timestamp }));
}

/** Latest value of a metric. `value` is NaN when the node does not report it. */
export async function getCurrentState(
	node: LiveWeatherNode,
	metric: keyof NodeFields,
): Promise<SensorReading> {
	const latest = (await metricPoints(node, metric)).at(-1);
	if (latest) {
		return { value: latest.value, unit: UNITS[metric], lastUpdated: latest.timestamp };
	}
	if (metric === 'temperature') {
		throw new Error(
			`No temperature from ${node.meshNode} (${node.name}) since ${node.deployedAt}`,
		);
	}
	return { value: Number.NaN, unit: '', lastUpdated: new Date() };
}

export async function getHistory(
	node: LiveWeatherNode,
	metric: keyof NodeFields,
	hours: number,
): Promise<HistoryPoint[]> {
	const start = new Date(Date.now() - hours * HOUR_MS);
	return (await metricPoints(node, metric)).filter((p) => p.timestamp >= start);
}
