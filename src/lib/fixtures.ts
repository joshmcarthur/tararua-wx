import type { HaStateObject } from './ha-types';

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
			(h, total) => 9.2 - (h / total) * 2.4 + Math.sin(h * 0.5) * 0.35,
			'°C',
		),
	'sensor.tarawx_kime_hut_humidity': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_humidity',
			hours,
			end,
			(h, total) => 78 + (h / total) * 14 + Math.cos(h * 0.4) * 3,
			'%',
		),
	'sensor.tarawx_kime_hut_pressure': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_pressure',
			hours,
			end,
			(h, total) => 1001.5 - (h / total) * 9.2 + Math.sin(h * 0.3) * 0.8,
			'hPa',
		),
	'sensor.tarawx_kime_hut_wind_speed': (hours, end) =>
		syntheticSeries(
			'sensor.tarawx_kime_hut_wind_speed',
			hours,
			end,
			(h, total) => 22 + (h / total) * 18 + Math.sin(h * 0.7) * 6,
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
