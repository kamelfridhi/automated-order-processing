const BUSINESS_TIME_ZONE = 'Europe/Berlin';

/** Today's date (YYYY-MM-DD) in the customer's time zone. */
export function todayInBusinessTimeZone(now = new Date()): string {
	return new Intl.DateTimeFormat('en-CA', { timeZone: BUSINESS_TIME_ZONE }).format(now);
}
