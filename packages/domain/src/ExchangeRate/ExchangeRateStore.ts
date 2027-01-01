import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import type { Runtime } from "../Runtime.ts";
import { ExchangeRates } from "./ExchangeRates.ts";

export const KeptRates = Schema.Struct({
  rates: ExchangeRates,
  /** When to ask the source again, in milliseconds since 1970. */
  refreshAt: Schema.Finite,
});
export type KeptRates = typeof KeptRates.Type;

/** Keeps the last known rates, which are the same for every user. */
export class ExchangeRateStore extends Context.Service<
  ExchangeRateStore,
  {
    readonly lastKnown: Effect.Effect<KeptRates | undefined, never, Runtime>;
    readonly keep: (rates: KeptRates) => Effect.Effect<void, never, Runtime>;
  }
>()("Buckit/ExchangeRateStore") {}
