import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { DistributionPlanRenaming } from "../src/DistributionPlan/DistributionPlanRenaming.decision.ts";

it.effect(
  "renaming a distribution plan always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(DistributionPlanRenaming, {
        source: "src/DistributionPlan/DistributionPlanRenaming.decision.ts",
        opaque: [],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(4);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
