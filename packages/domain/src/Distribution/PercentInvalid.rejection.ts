import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class PercentInvalid extends Domain.Rejection(
  "PercentInvalid",
  { percent: Schema.Finite },
  { description: "A percent is above 0, up to 100, and has two decimals at most. 12.5 is 12.5%." },
) {}
