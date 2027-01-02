import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { areExact } from "../src/Account/Account.aggregate.ts";
import { withAllHeld, withDistributionReversed } from "../src/Account/distributions.ts";
import { accountIdOf } from "../src/Account/Entry.id.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { DistributionReversal } from "../src/Distribution/DistributionReversal.decision.ts";
import {
  balanceWithoutPayments,
  debtsPaidBy,
  earmarkedAfterReversal,
  isPaidOnExactly,
  outstandingWithoutPayment,
  paidBy,
  paymentOn,
  takenBackFrom,
} from "../src/Distribution/reversal.ts";

it.effect(
  "reversing a distribution always keeps its rules and the account's",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(DistributionReversal, {
        source: "src/Distribution/DistributionReversal.decision.ts",
        opaque: [
          areExact,
          accountIdOf,
          withAllHeld,
          withDistributionReversed,
          withPastEntry,
          withReversal,
          balanceWithoutPayments,
          debtsPaidBy,
          earmarkedAfterReversal,
          isPaidOnExactly,
          outstandingWithoutPayment,
          paidBy,
          paymentOn,
          takenBackFrom,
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
