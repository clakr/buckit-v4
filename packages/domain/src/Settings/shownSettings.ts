import type * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { CalendarDate, todayIn } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import type { SettingsState } from "./Settings.aggregate.ts";

/** A user's settings as they read them, with the date it is for them now. */
export const ShownSettings = Schema.Struct({
  homeCurrency: Schema.NullOr(Currency).annotate({
    description: "The currency of the estimated total. Null until the user sets it.",
  }),
  timeZone: Schema.NullOr(Schema.String).annotate({
    description: "An IANA name. Null until the user sets it.",
  }),
  today: Schema.NullOr(CalendarDate).annotate({
    description:
      "Today's date in the user's time zone. Work out dates such as \"yesterday\" from it. Null until they set a time zone.",
  }),
});

export const shownSettings = (
  { homeCurrency, timeZone }: typeof SettingsState.Type,
  now: DateTime.Utc,
): typeof ShownSettings.Type => ({
  homeCurrency: homeCurrency === null ? null : homeCurrency.currency,
  timeZone,
  today: timeZone === null ? null : todayIn(timeZone, now),
});
