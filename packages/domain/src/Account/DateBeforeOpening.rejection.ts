import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class DateBeforeOpening extends Domain.Rejection(
  "DateBeforeOpening",
  { date: Schema.String, opened: Schema.String },
  {
    description:
      "The date is before the date of the account's opening balance, which already includes everything up to then.",
  },
) {}
