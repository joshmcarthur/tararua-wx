export function fmt(v: number, digits = 1): string {
	if (Number.isNaN(v)) return '—';

	return v.toFixed(digits);
}
