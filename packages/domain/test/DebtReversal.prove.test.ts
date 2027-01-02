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
import { accountIdOf } from "../src/Account/Entry.id.ts";
import { withParts } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { debtIdOf } from "../src/Debt/debtIdOf.ts";
import { DebtReversal } from "../src/Debt/DebtReversal.decision.ts";
import { isOn } from "../src/Sharing/members.ts";

// A reversal looks entries up, which the prover tries with up to two. What it does to buckets and
// goals is left to the stories, as for a transfer's reversal. The IDs taken out of an entry's ID are
// opaque because the prover otherwise checks a refusal against the debt of another ID.
it.effect(
  "reversing an entry of a debt always keeps its rules and the rules of its account",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(DebtReversal, {
        source: "src/Debt/DebtReversal.decision.ts",
        opaque: [
          isDistribution,
          debtIdOf,
          accountIdOf,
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
      expect(report.rules).toHaveLength(14);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
