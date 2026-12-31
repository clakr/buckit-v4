import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class InexactAmount extends Domain.Rejection(
  "InexactAmount",
  { amount: Schema.Finite },
  {
    description:
      "An amount must be a whole number of the currency's smallest unit, and small enough to be exact.",
  },
) {}
