import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { withHeld } from "../src/Account/earmarks.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { Transferring } from "../src/Account/Transferring.decision.ts";

it.effect(
  "a transfer always keeps its rules and the rules of both accounts",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(Transferring, {
        source: "src/Account/Transferring.decision.ts",
        opaque: [withPastEntry, withReversal, withHeld],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(12);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  300_000,
);
