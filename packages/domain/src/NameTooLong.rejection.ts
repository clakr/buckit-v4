import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class NameTooLong extends Domain.Rejection(
  "NameTooLong",
  { longest: Schema.Int },
  { description: "A name can't have more characters than the longest allowed." },
) {}
