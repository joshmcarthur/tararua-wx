/** Fields used from a row of `GET /api/v1/sources/<id>/messages` */
export type MeshMessage = {
	/** Sender name, split by MeshMonitor from the "name: text" channel message */
	fromName: string | null;
	text: string;
	/** Arrival time at MeshMonitor, epoch milliseconds */
	createdAt: number;
};

/** Raw shape returned by `GET /api/states/<entity_id>` */
export type HaStateObject = {
	entity_id: string;
	state: string;
	attributes: Record<string, unknown>;
	last_changed: string;
	last_updated: string;
};

export type SensorReading = {
	value: number;
	unit: string;
	lastUpdated: Date;
};

export type HistoryPoint = {
	value: number;
	timestamp: Date;
};

/** One row per calendar day (Pacific/Auckland), built at build time from raw history */
export type DailyStats = {
	date: string;
	tempMin: number;
	tempMax: number;
	tempMean: number;
	humidityMean: number;
	humidityMax: number;
	pressureMin: number;
	pressureMax: number;
	pressureMean: number;
	windMax: number;
	windMean: number;
	sparse: boolean;
};

export type DailyStatsInput = {
	tempHistory: HistoryPoint[];
	pressureHistory: HistoryPoint[];
	humidityHistory: HistoryPoint[];
	/** Omit or pass `[]` when the node has no wind sensor */
	windHistory?: HistoryPoint[];
};
