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
