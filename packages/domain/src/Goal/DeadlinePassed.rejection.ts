import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class DeadlinePassed extends Domain.Rejection(
  "DeadlinePassed",
  { deadline: Schema.String, earliest: Schema.String },
  {
    description:
      "A new deadline must be today or later, and this one has ended in the user's time zone or, if they have set none, everywhere in the world.",
  },
) {}
