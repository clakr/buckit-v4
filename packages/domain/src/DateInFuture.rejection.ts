import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class DateInFuture extends Domain.Rejection(
  "DateInFuture",
  { date: Schema.String, latest: Schema.String },
  {
    description:
      "The date has not started yet in the user's time zone or, if they have set none, anywhere in the world.",
  },
) {}
