import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class DatePassed extends Domain.Rejection(
  "DatePassed",
  { date: Schema.String, earliest: Schema.String },
  {
    description:
      "The date must be today's, and this one has ended in the user's time zone or, if they have set none, everywhere in the world.",
  },
) {}
