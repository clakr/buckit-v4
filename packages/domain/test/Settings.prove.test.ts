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
        ...report.commands.map(({ schema }) => schema),
        ...report.transitions.flatMap(({ commands }) => commands.map(({ verdict }) => verdict)),
      ];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved");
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
