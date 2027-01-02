import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import {
  Account,
  madeBy,
  earmarkReversal,
  partOf,
  makerOf,
  canReverse,
} from "../src/Account/Account.aggregate.ts";
import { AccountOpening } from "../src/Account/AccountOpening.decision.ts";
import { isDistribution } from "../src/Account/distributions.ts";
import { isClosedIn, withClosed, withHeld, leftAfter, changeIn } from "../src/Account/earmarks.ts";
import { withParts, isOwnEnough, partsTaken } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";
import { isOn } from "../src/Sharing/members.ts";

const proving = Prove.report(Account, {
  source: "src/Account/Account.aggregate.ts",
  decisions: [{ decision: AccountOpening, source: "src/Account/AccountOpening.decision.ts" }],
  opaque: [
    isDistribution,
    earliestToday,
    latestToday,
    decimalsOf,
    isCurrency,
    withPastEntry,
    withReversal,
    withHeld,
    isClosedIn,
    withClosed,
    isOn,
    withParts,
    leftAfter,
    madeBy,
    changeIn,
    isOwnEnough,
    partsTaken,
    earmarkReversal,
    partOf,
    makerOf,
    canReverse,
  ],
});

// The prover tries a map from the state with up to two entries. Only these commands look inside one,
// so their rules are checked that far, and everything else is proved for any number of entries.
const looksInside = ["RecordMoneyOut", "ReverseEntry", "ReleaseEarmark"];

it.effect(
  "recording money and correcting it always keep the account's rules",
  () =>
    Effect.gen(function* () {
      const report = yield* proving;
      const rules = [
        ...report.commands.map(({ command, schema }) => ({ command, verdict: schema })),
        ...report.transitions.flatMap(({ commands }) => commands),
      ];
      const kept = rules.every(
        ({ command, verdict }) =>
          verdict._tag === "Proved" ||
          (looksInside.includes(command) && verdict._tag === "Bounded"),
      );
      expect(kept, Prove.render(report)).toBe(true);
      expect(report.commands).toHaveLength(6);
      expect(report.transitions).toHaveLength(9);
      expect(report.initial).toBe(true);
      // The decisions that record these have proofs of their own, except for MoneyDistributed, which
      // only stories cover.
      expect(report.outside).toEqual([
        "AccountRenamed",
        "AccountClosed",
        "MoneyEarmarked",
        "EarmarkMoved",
        "BucketClosedInAccount",
        "GoalAbandonedInAccount",
        "TransferSent",
        "TransferReceived",
        "MoneyDistributed",
        "DistributionReversed",
      ]);
      for (const { accepted, dies } of report.commands) {
        expect(accepted).not.toBe(false);
        expect(dies).toBeUndefined();
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
