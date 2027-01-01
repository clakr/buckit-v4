import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { decimalsOf, isCurrency } from "../src/Currency.ts";
import { Settings } from "../src/Settings/Settings.aggregate.ts";
import { isTimeZone } from "../src/TimeZone.ts";

it.effect(
  "settings always keep their rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.report(Settings, {
        source: "src/Settings/Settings.aggregate.ts",
        opaque: [decimalsOf, isCurrency, isTimeZone],
      });
      const verdicts = [
        ...report.commands.map(({ command, schema }) => ({ command, verdict: schema })),
        ...report.transitions.flatMap(({ commands }) => commands),
      ];
      // A list is tried with up to two currencies, which the prover calls bounded.
      const kept = verdicts.every(
        ({ command, verdict }) =>
          verdict._tag === "Proved" ||
          (command === "SetHomeCurrencies" && verdict._tag === "Bounded"),
      );
      expect(kept, Prove.render(report)).toBe(true);
      expect(report.commands).toHaveLength(2);
      expect(report.transitions).toHaveLength(3);
      for (const { accepted, dies } of report.commands) {
        expect(accepted).not.toBe(false);
        expect(dies).toBeUndefined();
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  900_000,
);
