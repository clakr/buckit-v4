import type * as DateTime from "effect/DateTime";
import * as Schema from "effect/Schema";
import { CalendarDate, todayIn } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import { homeCurrenciesOf, type SettingsState } from "./Settings.aggregate.ts";

/** A user's settings as they read them, with the date it is for them now. */
export const ShownSettings = Schema.Struct({
  homeCurrencies: Schema.Array(Currency).annotate({
    description: "The currencies of the estimated totals. Empty until the user sets them.",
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
  settings: typeof SettingsState.Type,
  now: DateTime.Utc,
): typeof ShownSettings.Type => ({
  homeCurrencies: homeCurrenciesOf(settings).map(({ currency }) => currency),
  timeZone: settings.timeZone,
  today: settings.timeZone === null ? null : todayIn(settings.timeZone, now),
});
