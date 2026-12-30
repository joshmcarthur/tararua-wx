import type { HaStateObject, MeshMessage } from './ha-types';

/** Tararua-ish mock values for fixture mode */
const NOW = new Date();

function iso(d: Date): string {
	return d.toISOString();
}

function makeState(
	entityId: string,
	state: string,
	unit: string,
	lastChanged: Date,
): HaStateObject {
	return {
		entity_id: entityId,
		state,
		attributes: { unit_of_measurement: unit, friendly_name: entityId.split('.').pop() },
		last_changed: iso(lastChanged),
		last_updated: iso(lastChanged),
	};
}

/** Latest snapshot per entity (fixture mode) */
const CURRENT: Record<string, HaStateObject> = {
	'sensor.tarawx_kime_hut_temperature': makeState(
		'sensor.tarawx_kime_hut_temperature',
		'7.8',
		'°C',
		NOW,
	),
	'sensor.tarawx_kime_hut_humidity': makeState(
		'sensor.tarawx_kime_hut_humidity',
		'94',
		'%',
		NOW,
	),
	'sensor.tarawx_kime_hut_pressure': makeState(
		'sensor.tarawx_kime_hut_pressure',
		'993.2',
		'hPa',
		NOW,
	),
	'sensor.tarawx_kime_hut_wind_speed': makeState(
		'sensor.tarawx_kime_hut_wind_speed',
		'38',
		'km/h',
		NOW,
	),
};

/**
 * Build a synthetic history: one sample per hour over `hours`, ending at `end`.
 */
function syntheticSeries(
	entityId: string,
	hours: number,
	end: Date,
	series: (hourIndex: number, total: number) => number,
	unit: string,
): HaStateObject[] {
	const out: HaStateObject[] = [];
	const total = Math.max(hours, 1);
	for (let h = 0; h <= total; h += 1) {
		const t = new Date(end.getTime() - (total - h) * 60 * 60 * 1000);
		const v = series(h, total);
		out.push(
			makeState(entityId, v.toFixed(1), unit, t),
		);
	}
	return out;
}

const HISTORY_FACTORIES: Record<
	string,
	(hours: number, end: Date) => HaStateObject[]
> = {
	'sensor.tarawx_kime_hut_temperature': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_temperature',
			hours,
			end,
			(h, total) => {
				const t = total > 0 ? h / total : 0;
				const season = Math.sin(t * Math.PI * 2) * 6;
				return 8 + season + Math.sin(h * 0.15) * 1.2 - (h / Math.max(total, 1)) * 1.5;
			},
			'°C',
		),
	'sensor.tarawx_kime_hut_humidity': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_humidity',
			hours,
			end,
			(h, total) => {
				const t = total > 0 ? h / total : 0;
				const season = Math.cos(t * Math.PI * 2) * 12;
				return 82 + season + Math.cos(h * 0.12) * 4;
			},
			'%',
		),
	'sensor.tarawx_kime_hut_pressure': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_pressure',
			hours,
			end,
			(h, total) => {
				const t = total > 0 ? h / total : 0;
				return 998 + Math.sin(t * Math.PI * 2) * 4 + Math.sin(h * 0.08) * 1.2;
			},
			'hPa',
		),
	'sensor.tarawx_kime_hut_wind_speed': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_wind_speed',
			hours,
			end,
			(h, total) => {
				const t = total > 0 ? h / total : 0;
				const gust = Math.sin(t * Math.PI * 3) * 25;
				return Math.max(0, 18 + gust + Math.sin(h * 0.2) * 8);
			},
			'km/h',
		),
};

export function getFixtureCurrent(entityId: string): HaStateObject {
	const row = CURRENT[entityId];
	if (!row) {
		throw new Error(`[fixtures] No mock current state for entity: ${entityId}`);
	}
	return structuredClone(row);
}

export function getFixtureHistory(
	entityId: string,
	hours: number,
	end: Date = new Date(),
): HaStateObject[] {
	const factory = HISTORY_FACTORIES[entityId];
	if (!factory) {
		throw new Error(`[fixtures] No mock history for entity: ${entityId}`);
	}
	return factory(hours, end);
}

const HOUR_MS = 60 * 60 * 1000;

/** Tararua-ish mock beacons: one per node per hour over the last year */
export function getFixtureMessages(meshNodes: string[]): MeshMessage[] {
	const total = 8760;
	const end = Date.now();
	return meshNodes.flatMap((fromName) =>
		Array.from({ length: total + 1 }, (_, h) => {
			const phase = (h / total) * Math.PI * 2;
			const temp = 7 + Math.sin(phase) * 6 + Math.sin(h * 0.26) * 2;
			const humidity = 82 + Math.cos(phase) * 12 + Math.cos(h * 0.12) * 4;
			const pressure = 880 + Math.sin(phase) * 4 + Math.sin(h * 0.08) * 6;
			return {
				fromName,
				text: `seq=${h + 1} T=${temp.toFixed(1)} H=${humidity.toFixed(0)} P=${pressure.toFixed(0)} L=0 UV=0.0 V=4.00`,
				createdAt: end - (total - h) * HOUR_MS,
			};
		}),
	);
}
