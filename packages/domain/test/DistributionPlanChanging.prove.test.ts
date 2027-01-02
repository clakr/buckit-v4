import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import {
  bucketsNamedBy,
  debtsNamedBy,
  goalsNamedBy,
  areLines,
  debtLinesOf,
  earmarkLinesOf,
  whyNotLines,
} from "../src/Distribution/lines.ts";
import { DistributionPlanChanging } from "../src/DistributionPlan/DistributionPlanChanging.decision.ts";
import { canBeNamed, whyNotNamed } from "../src/DistributionPlan/planLines.ts";

it.effect(
  "changing a distribution plan always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(DistributionPlanChanging, {
        source: "src/DistributionPlan/DistributionPlanChanging.decision.ts",
        opaque: [
          bucketsNamedBy,
          debtsNamedBy,
          goalsNamedBy,
          canBeNamed,
          whyNotNamed,
          areLines,
          debtLinesOf,
          earmarkLinesOf,
          whyNotLines,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(12);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
