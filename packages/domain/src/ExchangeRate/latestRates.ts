import * as Clock from "effect/Clock";
import type * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import type { Runtime } from "../Runtime.ts";
import type { ExchangeRates } from "./ExchangeRates.ts";
import { ExchangeRateSource } from "./ExchangeRateSource.external.ts";
import { ExchangeRateStore } from "./ExchangeRateStore.ts";

const refreshEvery = Duration.toMillis("1 day");
const retryAfter = Duration.toMillis("1 hour");
const longestWait = "5 seconds";

/**
 * The latest rates, asked of their source at most once a day. When it fails or is too slow, the
 * last known ones, or none, serve for an hour until the next try.
 */
export const latestRates: Effect.Effect<
  Effect.Effect<ExchangeRates, never, Runtime>,
  never,
  ExchangeRateStore | Context.Service.Identifier<typeof ExchangeRateSource>
> = Effect.gen(function* () {
  const source = yield* ExchangeRateSource;
  const store = yield* ExchangeRateStore;
  return Effect.gen(function* () {
    const now = yield* Clock.currentTimeMillis;
    const known = yield* store.lastKnown;
    if (known !== undefined && now < known.refreshAt) return known.rates;
    return yield* source.latest().pipe(
      Effect.timeout(longestWait),
      Effect.matchEffect({
        onSuccess: (rates) =>
          Effect.as(store.keep({ rates, refreshAt: now + refreshEvery }), rates),
        onFailure: () =>
          Effect.gen(function* () {
            // Another request may have kept newer rates in the meantime.
            const newest = yield* store.lastKnown;
            if (newest !== undefined && now < newest.refreshAt) return newest.rates;
            const rates = newest?.rates ?? {};
            yield* store.keep({ rates, refreshAt: now + retryAfter });
            return rates;
          }),
      }),
    );
  });
});
