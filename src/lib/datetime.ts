export const NZ_TIME_ZONE = 'Pacific/Auckland';

export function formatNzDateTime(d: Date): string {
	return d.toLocaleString('en-NZ', {
		timeZone: NZ_TIME_ZONE,
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		hour: '2-digit',
		minute: '2-digit',
	});
}

const MINUTE_MS = 60_000;

export type DataAge = {
	level: 'fresh' | 'ageing' | 'old';
	label: string;
};

/**
 * Nodes send every 5 to 15 minutes and the site rebuilds every 15 to 30 minutes,
 * so a healthy node can show an age of about 45 minutes.
 */
export function describeDataAge(updatedAt: Date, now: Date): DataAge {
	// A visitor's clock can be behind the reading
	const minutes = Math.max(
		0,
		Math.floor((now.getTime() - updatedAt.getTime()) / MINUTE_MS),
	);
	const hours = Math.floor(minutes / 60);
	const age =
		minutes < 1
			? 'just now'
			: hours < 1
				? `${minutes} min ago`
				: hours < 48
					? `${hours} hr ago`
					: `${Math.floor(hours / 24)} days ago`;

	if (minutes < 60) return { level: 'fresh', label: `Updated ${age}` };
	if (minutes <= 180) return { level: 'ageing', label: `Updated ${age}` };
	return { level: 'old', label: `Old data: ${age}` };
}
