import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { madeBy } from "../src/Account/Account.aggregate.ts";
import { changeIn, isClosedIn, withHeld, leftAfter } from "../src/Account/earmarks.ts";
import { withParts, isOwnEnough, partsTaken } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";
import { DebtStarting } from "../src/Debt/DebtStarting.decision.ts";
import { isOn } from "../src/Sharing/members.ts";

// The prover tries the list of accounts, and what buckets and goals hold in one, with up to two.
it.effect(
  "starting a debt always keeps its rules and the rules of its account",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(DebtStarting, {
        source: "src/Debt/DebtStarting.decision.ts",
        opaque: [
          earliestToday,
          latestToday,
          withPastEntry,
          withReversal,
          withHeld,
          changeIn,
          isClosedIn,
          decimalsOf,
          isCurrency,
          isOn,
          withParts,
          leftAfter,
          madeBy,
          isOwnEnough,
          partsTaken,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(17);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
