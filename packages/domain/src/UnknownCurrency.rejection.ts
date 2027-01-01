import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";

export class UnknownCurrency extends Domain.Rejection(
  "UnknownCurrency",
  { currency: Schema.String },
  { description: "The currency must be the uppercase ISO 4217 code of a current currency." },
) {}
