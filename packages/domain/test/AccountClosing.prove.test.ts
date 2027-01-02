import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { AccountClosing } from "../src/Account/AccountClosing.decision.ts";
import { heldEarmarks } from "../src/Account/earmarks.ts";
import { isOn } from "../src/Sharing/members.ts";

it.effect(
  "closing an account always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(AccountClosing, {
        source: "src/Account/AccountClosing.decision.ts",
        opaque: [heldEarmarks, isOn],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(13);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  600_000,
);
