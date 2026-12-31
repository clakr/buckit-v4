import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class InvalidCursor extends Domain.Rejection(
  "InvalidCursor",
  { cursor: Schema.String },
  { description: "A cursor must be one that an earlier page returned." },
) {}
