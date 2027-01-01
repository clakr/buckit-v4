import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class DateBeforeDebt extends Domain.Rejection(
  "DateBeforeDebt",
  { date: Schema.String, started: Schema.String },
  { description: "The date is before the date the debt started." },
) {}
