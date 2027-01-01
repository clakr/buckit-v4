import * as Cloudflare from "@alchemy.run/cloudflare";
import { ExchangeRateStore, KeptRates } from "@buckit/domain/ExchangeRate/ExchangeRateStore";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

const ExchangeRateCache = Cloudflare.KV.Namespace("ExchangeRateCache");

const key = "latest";
const KeptRatesJson = Schema.fromJsonString(KeptRates);
const encode = Schema.encodeSync(KeptRatesJson);
const decode = Schema.decodeUnknownEffect(KeptRatesJson);

/** Rates are only for estimates, so the overview works without this cache when it can't be reached. */
export const KvRateStore = Layer.effect(
  ExchangeRateStore,
  Effect.gen(function* () {
    const cache = yield* Cloudflare.KV.ReadWriteNamespace(yield* ExchangeRateCache);
    return {
      lastKnown: cache.get(key).pipe(
        Effect.flatMap((kept) => (kept === null ? Effect.succeed(undefined) : decode(kept))),
        Effect.catch((error) =>
          Effect.as(Effect.logWarning("Could not read the kept exchange rates", error), undefined),
        ),
      ),
      keep: (rates) =>
        cache
          .put(key, encode(rates))
          .pipe(
            Effect.catch((error) => Effect.logWarning("Could not keep the exchange rates", error)),
          ),
    };
  }),
).pipe(Layer.provide(Cloudflare.KV.ReadWriteNamespaceBinding));
