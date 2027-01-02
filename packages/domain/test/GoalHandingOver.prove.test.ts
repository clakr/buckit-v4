import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { GoalHandingOver } from "../src/Goal/GoalHandingOver.decision.ts";
import { isOn } from "../src/Sharing/members.ts";

it.effect(
  "handing over a goal always keeps its rules and frees and claims the name",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(GoalHandingOver, {
        source: "src/Goal/GoalHandingOver.decision.ts",
        opaque: [isOn],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(6);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
