import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class LineAmountInvalid extends Domain.Rejection(
  "LineAmountInvalid",
  { amount: Schema.Finite },
  {
    description:
      "The fixed amount of a line is a whole number of the currency's smallest unit, above zero.",
  },
) {}
