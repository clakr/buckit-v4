import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class LineRepeated extends Domain.Rejection(
  "LineRepeated",
  { id: Schema.String },
  {
    description:
      "Two lines are for the same bucket, goal or debt, whose ID is returned. Put them together in one line.",
  },
) {}
