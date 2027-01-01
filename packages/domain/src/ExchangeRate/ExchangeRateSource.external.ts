import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { ExchangeRates } from "./ExchangeRates.ts";

export class RatesUnavailable extends Schema.TaggedError<RatesUnavailable>()(
  "RatesUnavailable",
  {},
) {}

export class ExchangeRateSource extends Domain.ExternalSystem(
  "ExchangeRateSource",
  { latest: { success: ExchangeRates, error: RatesUnavailable } },
  { description: "Publishes exchange rates for every currency, at least once a day." },
) {}
