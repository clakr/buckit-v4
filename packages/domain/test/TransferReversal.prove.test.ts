import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import {
  earmarkReversal,
  partOf,
  madeBy,
  makerOf,
  canReverse,
} from "../src/Account/Account.aggregate.ts";
import { isDistribution } from "../src/Account/distributions.ts";
import { changeIn, withHeld, leftAfter } from "../src/Account/earmarks.ts";
import { withParts } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { TransferReversal } from "../src/Account/TransferReversal.decision.ts";
import { isOn } from "../src/Sharing/members.ts";

// A reversal looks entries up, which the prover tries with up to two on each account. What it does
// to buckets and goals is left to the stories: looking them up too, on both accounts, takes the prover too long.
it.effect(
  "reversing a transfer always keeps its rules and the rules of both accounts",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(TransferReversal, {
        source: "src/Account/TransferReversal.decision.ts",
        opaque: [
          isDistribution,
          withPastEntry,
          withReversal,
          withHeld,
          changeIn,
          earmarkReversal,
          partOf,
          isOn,
          withParts,
          leftAfter,
          madeBy,
          makerOf,
          canReverse,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(10);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
