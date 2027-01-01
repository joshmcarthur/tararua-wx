import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeDataAge } from './datetime.ts';

test('describeDataAge changes level at 1 hour and after 3 hours', () => {
	const now = new Date('2027-01-02T00:00:00Z');
	const ageOf = (minutes: number) =>
		describeDataAge(new Date(now.getTime() - minutes * 60_000), now);

	assert.deepEqual(ageOf(-5), { level: 'fresh', label: 'Updated just now' });
	assert.deepEqual(ageOf(59), { level: 'fresh', label: 'Updated 59 min ago' });
	assert.deepEqual(ageOf(60), { level: 'ageing', label: 'Updated 1 hr ago' });
	assert.deepEqual(ageOf(180), { level: 'ageing', label: 'Updated 3 hr ago' });
	assert.deepEqual(ageOf(181), { level: 'old', label: 'Old data: 3 hr ago' });
	assert.deepEqual(ageOf(48 * 60), { level: 'old', label: 'Old data: 2 days ago' });
});
