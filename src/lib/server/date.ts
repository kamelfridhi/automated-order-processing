const BUSINESS_TIME_ZONE = 'Europe/Berlin';

/** Calendar date (YYYY-MM-DD) of an instant in the customer's time zone. */
export function dateInBusinessTimeZone(instant: Date | string): string {
	const date = typeof instant === 'string' ? new Date(instant) : instant;
	return new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE }).format(date);
}

/** Today's date (YYYY-MM-DD) in the customer's time zone. */
export function todayInBusinessTimeZone(now = new Date()): string {
	return dateInBusinessTimeZone(now);
}
