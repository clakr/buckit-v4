import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class NameChanged extends Domain.Rejection(
  "NameChanged",
  { name: Schema.String },
  {
    description:
      "The name that was looked up is not its name now, which is returned. Send the request again.",
  },
) {}
