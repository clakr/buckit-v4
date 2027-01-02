import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { madeBy } from "../src/Account/Account.aggregate.ts";
import { changeIn, heldFor, heldWith, withHeld, leftAfter } from "../src/Account/earmarks.ts";
import { withParts, isOwnEnough, partsTaken, canMove, movablePart } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { Transferring } from "../src/Account/Transferring.decision.ts";
import { isUsedIn, withAccount } from "../src/Account/usedAccounts.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { isOn } from "../src/Sharing/members.ts";

// What a bucket or goal holds is only compared or recorded, so the prover needn't look it up. What
// all of them hold together is still proved.
it.effect(
  "a transfer always keeps its rules and the rules of both accounts",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(Transferring, {
        source: "src/Account/Transferring.decision.ts",
        opaque: [
          earliestToday,
          latestToday,
          withPastEntry,
          withReversal,
          withHeld,
          changeIn,
          heldFor,
          heldWith,
          isUsedIn,
          withAccount,
          isOn,
          withParts,
          leftAfter,
          madeBy,
          isOwnEnough,
          partsTaken,
          canMove,
          movablePart,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(18);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
