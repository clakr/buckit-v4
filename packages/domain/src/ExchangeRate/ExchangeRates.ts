import * as Schema from "effect/Schema";
import { CalendarDate } from "../CalendarDate.ts";

/** Each currency's latest rate, by currency code, with the date its source gave it. */
export const ExchangeRates = Schema.Record(
  Schema.String,
  Schema.Struct({ perEuro: Schema.Finite, date: CalendarDate }),
);
export type ExchangeRates = typeof ExchangeRates.Type;
