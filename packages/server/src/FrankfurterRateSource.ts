import { CalendarDate } from "@buckit/domain/CalendarDate";
import { isCurrency } from "@buckit/domain/Currency";
import {
  ExchangeRateSource,
  RatesUnavailable,
} from "@buckit/domain/ExchangeRate/ExchangeRateSource.external";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Schema from "effect/Schema";

/** Asks for every currency, so that it never shows which ones a user has. */
const latestRates = "https://api.frankfurter.dev/v2/rates?base=EUR";

const FrankfurterRates = Schema.Array(
  Schema.Struct({
    date: CalendarDate,
    base: Schema.Literal("EUR"),
    quote: Schema.String,
    rate: Schema.Finite.check(Schema.isGreaterThan(0)),
  }),
);

export const FrankfurterRateSource = ExchangeRateSource.toLayer(
  Effect.gen(function* () {
    const http = HttpClient.filterStatusOk(yield* HttpClient.HttpClient);
    return {
      latest: () =>
        http.get(latestRates).pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(FrankfurterRates)),
          Effect.map((rates) =>
            Object.fromEntries(
              rates
                .filter(({ quote }) => isCurrency(quote))
                .map(({ quote, rate, date }) => [quote, { perEuro: rate, date }]),
            ),
          ),
          // An answer without any must never take the place of the last known rates.
          Effect.filterOrFail(
            (rates) => Object.keys(rates).length > 0,
            () => new RatesUnavailable(),
          ),
          Effect.tapError((error) => Effect.logWarning("Could not fetch exchange rates", error)),
          Effect.mapError(() => new RatesUnavailable()),
        ),
    };
  }),
);
