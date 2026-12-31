import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class NoteTooLong extends Domain.Rejection(
  "NoteTooLong",
  { longest: Schema.Int },
  { description: "A note can't have more characters than the longest allowed." },
) {}
