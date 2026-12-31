import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class InvalidDate extends Domain.Rejection(
  "InvalidDate",
  { date: Schema.String },
  { description: "A date must be a real calendar date, written as YYYY-MM-DD." },
) {}
