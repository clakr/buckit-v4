import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export const CalendarDate = Schema.String;

export const isCalendarDate = (text: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  Option.match(DateTime.make(`${text}T00:00:00Z`), {
    onNone: () => false,
    onSome: (date) => DateTime.formatIsoDateUtc(date) === text,
  });

export const todayIn = (timeZone: string, now: DateTime.Utc): string =>
  DateTime.formatIsoDate(DateTime.makeZonedUnsafe(now, { timeZone }));

/** Today's date in the user's time zone. Until they set one, the date where the day ends last, at UTC-12. */
export const earliestToday = (timeZone: string | null, now: DateTime.Utc): string =>
  timeZone === null
    ? DateTime.formatIsoDateUtc(DateTime.subtractDuration(now, "12 hours"))
    : todayIn(timeZone, now);

/** Today's date in the user's time zone. Until they set one, the date where the day starts first, at UTC+14. */
export const latestToday = (timeZone: string | null, now: DateTime.Utc): string =>
  timeZone === null
    ? DateTime.formatIsoDateUtc(DateTime.addDuration(now, "14 hours"))
    : todayIn(timeZone, now);

/** The dates that today can be for a user. */
export interface Today {
  readonly earliest: string;
  readonly latest: string;
}

export const todayFor = (timeZone: string | null, now: DateTime.Utc): Today => ({
  earliest: earliestToday(timeZone, now),
  latest: latestToday(timeZone, now),
});

export const isAfter = (date: string, other: string): boolean => date > other;
