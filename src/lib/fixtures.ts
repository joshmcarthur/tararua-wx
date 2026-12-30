import type { MeshMessage } from './weather-types';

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
