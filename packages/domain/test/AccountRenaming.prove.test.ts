import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { AccountRenaming } from "../src/Account/AccountRenaming.decision.ts";
import { isOn } from "../src/Sharing/members.ts";

it.effect(
  "renaming an account always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(AccountRenaming, {
        source: "src/Account/AccountRenaming.decision.ts",
        opaque: [isOn],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(12);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  600_000,
);
