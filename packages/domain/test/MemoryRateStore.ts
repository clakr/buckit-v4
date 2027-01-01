import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { ExchangeRateStore, type KeptRates } from "../src/ExchangeRate/ExchangeRateStore.ts";

export const MemoryRateStore = Layer.sync(ExchangeRateStore, () => {
  let kept: KeptRates | undefined;
  return {
    lastKnown: Effect.sync(() => kept),
    keep: (rates) =>
      Effect.sync(() => {
        kept = rates;
      }),
  };
});
