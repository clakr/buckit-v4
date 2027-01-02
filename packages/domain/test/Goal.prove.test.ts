import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { withAccount } from "../src/Account/usedAccounts.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";
import { Goal } from "../src/Goal/Goal.aggregate.ts";
import { isOn } from "../src/Sharing/members.ts";

it.effect(
  "changing a goal always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.report(Goal, {
        source: "src/Goal/Goal.aggregate.ts",
        opaque: [earliestToday, latestToday, decimalsOf, isCurrency, withAccount, isOn],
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
      expect(report.transitions).toHaveLength(3);
      expect(report.initial).toBe(true);
      for (const { accepted, dies } of report.commands) {
        expect(accepted).not.toBe(false);
        expect(dies).toBeUndefined();
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  300_000,
);
