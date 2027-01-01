import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { withClosed } from "../src/Account/earmarks.ts";
import { areSameAccounts } from "../src/Account/usedAccounts.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { GoalAbandoning } from "../src/Goal/GoalAbandoning.decision.ts";

// A goal is abandoned in a list of accounts, which the prover tries with up to two.
it.effect(
  "abandoning a goal always keeps its rules and those of its accounts",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(GoalAbandoning, {
        source: "src/Goal/GoalAbandoning.decision.ts",
        opaque: [earliestToday, latestToday, areSameAccounts, withClosed],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(16);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
