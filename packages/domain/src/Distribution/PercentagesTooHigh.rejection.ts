import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class PercentagesTooHigh extends Domain.Rejection(
  "PercentagesTooHigh",
  { percent: Schema.Finite },
  { description: "The percentages add up to more than 100. Their sum is returned." },
) {}
