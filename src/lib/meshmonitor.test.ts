import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupBeacons, parseBeacon } from './meshmonitor.ts';

test('parseBeacon reads optional, negative and unusable fields', () => {
	assert.deepEqual(parseBeacon('seq=1271 T=-1.5 H=86 P=nan UV=0.0 V=4.04'), {
		seq: 1271,
		T: -1.5,
		H: 86,
		UV: 0,
		V: 4.04,
	});
	assert.equal(parseBeacon('anyone near Powell? T=5'), null);
});

test('groupBeacons drops repeats but keeps a seq that restarts', () => {
	const row = (seq: number, createdAt: number) => ({
		fromName: 'tararuawx-476c8d',
		text: `seq=${seq} T=11.1`,
		createdAt,
	});
	// MeshMonitor returns newest first
	const grouped = groupBeacons([row(1, 5), row(2, 4), row(2, 3), row(1, 2)]);
	assert.deepEqual(
		grouped.get('tararuawx-476c8d')?.map((b) => [b.values.seq, b.timestamp.getTime()]),
		[[1, 2], [2, 3], [1, 5]],
	);
});
