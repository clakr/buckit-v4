import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { InvitationAnswering } from "../src/Sharing/InvitationAnswering.decision.ts";
import { isInvited, isOn } from "../src/Sharing/members.ts";

it.effect(
  "answering an invitation always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(InvitationAnswering, {
        source: "src/Sharing/InvitationAnswering.decision.ts",
        opaque: [isInvited, isOn],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(14);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
