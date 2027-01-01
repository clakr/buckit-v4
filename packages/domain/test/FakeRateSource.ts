import * as Effect from "effect/Effect";
import type { ExchangeRates } from "../src/ExchangeRate/ExchangeRates.ts";
import {
  ExchangeRateSource,
  RatesUnavailable,
} from "../src/ExchangeRate/ExchangeRateSource.external.ts";

type Answer = ExchangeRates | "fails" | "never answers";

/** Gives these answers in turn, and breaks the story when it is asked more often than that. */
export const FakeRateSource = (...answers: Array<Answer>) =>
  ExchangeRateSource.toLayer(
    Effect.sync(() => {
      let asked = 0;
      return {
        latest: () =>
          Effect.suspend(() => {
            const answer = answers[asked++];
            if (answer === undefined) return Effect.die(`Asked for rates ${asked} times`);
            if (answer === "fails") return Effect.fail(new RatesUnavailable());
            return answer === "never answers" ? Effect.never : Effect.succeed(answer);
          }),
      };
    }),
  );
