import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { emailKey, isEmail } from "../src/Email.ts";
import { Inviting } from "../src/Sharing/Inviting.decision.ts";
import { hasMember, isInvited } from "../src/Sharing/members.ts";

it.effect(
  "inviting someone always keeps its rules",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(Inviting, {
        source: "src/Sharing/Inviting.decision.ts",
        opaque: [emailKey, isEmail, hasMember, isInvited],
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
