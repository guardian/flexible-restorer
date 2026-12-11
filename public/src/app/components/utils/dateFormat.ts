import { format, formatDistanceStrict, isSameDay, subDays } from 'date-fns';

/** e.g. "14:30, 03 October 2026". */
const formatLongDateTime = (date: Date): string =>
	format(date, 'HH:mm, dd MMMM yyyy');

/** e.g. "Until 3 Oct 2026". */
const formatUntilDate = (date: Date): string =>
	format(date, "'Until' d MMM yyyy");

/** e.g. "14:30, 03 Oct 2026". */
const formatSnapshotDateTime = (date: Date): string =>
	format(date, 'HH:mm, dd MMM yyyy');

// Each zone's abbreviation comes from the locale where it's conventional (e.g. en-US gives "EDT").
const WORLD_TIME_ZONES = [
	{ region: 'UK', timeZone: 'Europe/London', locale: 'en-GB' },
	{ region: 'EU', timeZone: 'Europe/Paris', locale: 'en-GB' },
	{ region: 'US', timeZone: 'America/New_York', locale: 'en-US' },
	{ region: 'AU', timeZone: 'Australia/Sydney', locale: 'en-AU' },
] as const;

type WorldTime = { region: string; time: string };

/**
 * The time as "HH:mm ZONE" in the UK, EU, US (Eastern) and Australia
 * (Eastern). Zone names follow daylight saving, e.g. CET/CEST.
 */
const formatWorldTimes = (date: Date): WorldTime[] =>
	WORLD_TIME_ZONES.map(({ region, timeZone, locale }) => {
		const parts = new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			hour: '2-digit',
			minute: '2-digit',
		}).formatToParts(date);
		const part = (type: Intl.DateTimeFormatPartTypes): string =>
			parts.find((p) => p.type === type)?.value ?? '';
		const zone =
			new Intl.DateTimeFormat(locale, { timeZone, timeZoneName: 'short' })
				.formatToParts(date)
				.find((p) => p.type === 'timeZoneName')?.value ?? timeZone;
		return {
			region,
			time: `${part('hour')}:${part('minute')} ${zone}`,
		};
	});

/** Heading for a group of same-day snapshots: "Today", "Yesterday" or e.g. "03 Oct 2026". */
const formatGroupDate = (date: Date, now: Date = new Date()): string => {
	if (isSameDay(date, now)) {
		return 'Today';
	}
	if (isSameDay(date, subDays(now, 1))) {
		return 'Yesterday';
	}
	return format(date, 'dd MMM yyyy');
};

/**
 * Humanised distance between `createdDate` and `from` (defaults to now), without
 * the "ago"/"in" suffix (the caller appends it). A few singular/small cases are
 * expressed as "a few seconds", "a minute" or "an hour".
 */
const relativeDate = (createdDate: Date, from: Date = new Date()): string => {
	const distance = formatDistanceStrict(createdDate, from);
	// Single-digit second gaps read as "a few seconds";
	// 10+ seconds keep the numeric form.
	if (/^\d seconds?$/.test(distance)) {
		return 'a few seconds';
	}
	if (distance === '1 minute') {
		return 'a minute';
	}
	if (distance === '1 hour') {
		return 'an hour';
	}
	return distance;
};

export {
	formatGroupDate,
	formatLongDateTime,
	formatSnapshotDateTime,
	formatUntilDate,
	formatWorldTimes,
	relativeDate,
};
export type { WorldTime };
