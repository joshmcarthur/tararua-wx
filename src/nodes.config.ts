/**
 * Central registry of mesh nodes and their Home Assistant entity IDs.
 * Add a new entry here when you deploy another sensor location.
 */
export type NodeEntities = {
	temperature: string;
	humidity: string;
	pressure: string;
	/** When omitted, wind is not shown and no wind history is fetched */
	windSpeed?: string;
};

export type ThemeGradients = {
	dark: string;
	light: string;
};

export type WeatherNode = {
	id: string;
	name: string;
	/** Metres above sea level */
	elevation: number;
	/** [lat, lon] WGS84 */
	coordinates: [number, number];
	entities: NodeEntities;
	/** Sky behind overview card (see design-exploration.html) */
	skyGradient: ThemeGradients;
	/** Detail page hero sky (taller gradient) */
	heroSkyGradient: ThemeGradients;
	/** SVG path `d` for ridgeline at bottom of card sky, viewBox 0 0 500 50 */
	ridgePath: string;
};

export const nodes: WeatherNode[] = [
	{
		id: 'kime-hut',
		name: 'Kime Hut',
		elevation: 1427,
		coordinates: [-40.861, 175.394],
		entities: {
			temperature: 'sensor.tarawx_kime_hut_temperature',
			humidity: 'sensor.tarawx_kime_hut_humidity',
			pressure: 'sensor.tarawx_kime_hut_pressure',
			windSpeed: 'sensor.tarawx_kime_hut_wind_speed',
		},
		skyGradient: {
			dark: 'linear-gradient(180deg, #0c1220 0%, #1a2540 40%, #2d3f5e 70%, #1a1e2e 100%)',
			light:
				'linear-gradient(180deg, #7898b8 0%, #96b0c8 30%, #b0c4d4 60%, #c8d4de 85%, #dce2e8 100%)',
		},
		heroSkyGradient: {
			dark: 'linear-gradient(180deg, #0c1220 0%, #162038 30%, #2a3a5e 55%, #3d4a6b 75%, #1a1e2e 100%)',
			light:
				'linear-gradient(180deg, #7898b8 0%, #90aac4 30%, #aabcd0 55%, #c0ccda 75%, #d8e0e6 100%)',
		},
		ridgePath:
			'M0,30 Q40,15 80,20 Q120,25 160,12 Q200,0 240,8 Q280,16 320,10 Q360,4 400,15 Q440,26 480,18 L500,22 L500,50 L0,50 Z',
	},
];
