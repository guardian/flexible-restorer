import { describe, expect, it } from 'vitest';
import {
	formatCreatedDate,
	formatGroupDate,
	formatSnapshotDateTime,
	formatUntilDate,
	formatWorldTimes,
	relativeDate,
} from './dateFormat';

// Build dates from local-time components (no UTC offset) so the assertions are
// stable regardless of the timezone the tests run in — the helpers format in
// local time.
const at = (
	year: number,
	monthIndex: number,
	day: number,
	hours = 12,
	minutes = 0,
	seconds = 0,
): Date => new Date(year, monthIndex, day, hours, minutes, seconds);

describe('formatCreatedDate', () => {
	it('splits the date into time, ordinal suffix and month', () => {
		expect(formatCreatedDate(at(2026, 9, 3, 14, 30, 45))).toEqual({
			prefix: '14:30:45 on 3',
			ordinal: 'rd',
			month: 'October',
		});
	});

	it('zero-pads the time components', () => {
		expect(formatCreatedDate(at(2026, 0, 1, 9, 5, 7)).prefix).toBe(
			'09:05:07 on 1',
		);
	});
});

describe('formatUntilDate', () => {
	it('formats as "Until d MMM yyyy"', () => {
		expect(formatUntilDate(at(2026, 9, 3))).toBe('Until 3 Oct 2026');
	});
});

describe('formatSnapshotDateTime', () => {
	it('formats as "HH:mm, dd MMM yyyy" with a 24-hour clock', () => {
		expect(formatSnapshotDateTime(at(2026, 9, 3, 14, 30, 45))).toBe(
			'14:30, 03 Oct 2026',
		);
		expect(formatSnapshotDateTime(at(2026, 0, 1, 9, 5, 7))).toBe(
			'09:05, 01 Jan 2026',
		);
	});
});

describe('formatWorldTimes', () => {
	it('shows summer time zones in June', () => {
		expect(formatWorldTimes(new Date('2026-06-12T03:21:15Z'))).toEqual([
			{ region: 'UK', time: '04:21 BST' },
			{ region: 'EU', time: '05:21 CEST' },
			{ region: 'US', time: '23:21 EDT' },
			{ region: 'AU', time: '13:21 AEST' },
		]);
	});

	it('follows daylight saving changes in December', () => {
		expect(formatWorldTimes(new Date('2026-12-03T15:00:00Z'))).toEqual([
			{ region: 'UK', time: '15:00 GMT' },
			{ region: 'EU', time: '16:00 CET' },
			{ region: 'US', time: '10:00 EST' },
			{ region: 'AU', time: '02:00 AEDT' },
		]);
	});
});

describe('formatGroupDate', () => {
	const now = at(2026, 9, 3, 9, 0, 0);

	it('returns "Today" for any time on the same calendar day', () => {
		expect(formatGroupDate(at(2026, 9, 3, 0, 0, 0), now)).toBe('Today');
		expect(formatGroupDate(at(2026, 9, 3, 23, 59, 59), now)).toBe('Today');
	});

	it('returns "Yesterday" for the previous calendar day', () => {
		expect(formatGroupDate(at(2026, 9, 2, 23, 59, 59), now)).toBe(
			'Yesterday',
		);
		expect(formatGroupDate(at(2026, 9, 2, 0, 0, 0), now)).toBe('Yesterday');
	});

	it('formats older dates as "dd MMM yyyy"', () => {
		expect(formatGroupDate(at(2026, 9, 1), now)).toBe('01 Oct 2026');
		expect(formatGroupDate(at(2025, 11, 25), now)).toBe('25 Dec 2025');
	});
});

describe('relativeDate', () => {
	const base = at(2026, 9, 3, 12, 0, 0);
	const before = (ms: number): Date => new Date(base.getTime() - ms);

	it('returns the strict distance between the two dates, without a suffix', () => {
		expect(relativeDate(before(5_000), base)).toBe('a few seconds');
		expect(relativeDate(before(30_000), base)).toBe('30 seconds');
		expect(relativeDate(before(60_000), base)).toBe('a minute');
		expect(relativeDate(before(5 * 60_000), base)).toBe('5 minutes');
		expect(relativeDate(before(60 * 60_000), base)).toBe('an hour');
		expect(relativeDate(before(2 * 60 * 60_000), base)).toBe('2 hours');
		expect(relativeDate(before(24 * 60 * 60_000), base)).toBe('1 day');
	});
});
