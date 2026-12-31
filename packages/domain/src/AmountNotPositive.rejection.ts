import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class AmountNotPositive extends Domain.Rejection(
  "AmountNotPositive",
  { amount: Schema.Finite },
  { description: "An amount must be more than zero." },
) {}
