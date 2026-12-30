import type { MeshMessage } from './ha-types';
import { getFixtureMessages } from './fixtures.ts';

const HOUR_MS = 60 * 60 * 1000;
const YEAR_MS = 8760 * HOUR_MS;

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
export async function fetchMessages(meshNodes: string[]): Promise<MeshMessage[]> {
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
