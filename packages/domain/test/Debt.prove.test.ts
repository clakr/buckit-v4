import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { Debt } from "../src/Debt/Debt.aggregate.ts";

it.effect(
  "writing off a debt always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.report(Debt, {
        source: "src/Debt/Debt.aggregate.ts",
        opaque: [earliestToday, latestToday, withPastEntry, withReversal],
      });
      const verdicts = [
        ...report.commands.map(({ schema }) => schema),
        ...report.transitions.flatMap(({ commands }) => commands.map(({ verdict }) => verdict)),
      ];
      expect(
        verdicts.every(({ _tag }) => _tag === "Proved"),
        Prove.render(report),
      ).toBe(true);
      expect(report.commands).toHaveLength(1);
      expect(report.transitions).toHaveLength(4);
      expect(report.initial).toBe(true);
      for (const { accepted, dies } of report.commands) {
        expect(accepted).not.toBe(false);
        expect(dies).toBeUndefined();
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  300_000,
);
