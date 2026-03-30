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

