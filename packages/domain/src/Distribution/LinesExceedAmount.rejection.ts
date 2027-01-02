import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";

export class LinesExceedAmount extends Domain.Rejection(
  "LinesExceedAmount",
  { amount: Amount, total: Schema.Finite },
  {
    description:
      "The lines add up to more than the amount to distribute. Both are returned, in the currency's smallest unit. Ask the user which line to lower.",
  },
) {}
