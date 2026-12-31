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

/** The date where the day starts first, at UTC+14. */
export const latestDateAt = (now: DateTime.Utc): string =>
  DateTime.formatIsoDateUtc(DateTime.addDuration(now, "14 hours"));

/** The date where the day ends last, at UTC-12. */
export const earliestDateAt = (now: DateTime.Utc): string =>
  DateTime.formatIsoDateUtc(DateTime.subtractDuration(now, "12 hours"));

export const isAfter = (date: string, other: string): boolean => date > other;
