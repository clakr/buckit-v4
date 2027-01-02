import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { madeBy } from "../src/Account/Account.aggregate.ts";
import { EarmarkMoving } from "../src/Account/EarmarkMoving.decision.ts";
import {
  heldFor,
  heldWith,
  isClosedIn,
  withHeld,
  leftAfter,
  changeIn,
} from "../src/Account/earmarks.ts";
import { withParts, partOfUser } from "../src/Account/parts.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { isUsedIn, withAccount } from "../src/Account/usedAccounts.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";
import { isOn } from "../src/Sharing/members.ts";

// What a bucket or goal holds is only compared or recorded, so the prover needn't look it up. What
// all of them hold together is still proved.
it.effect(
  "moving an earmark always keeps its rules and the account's",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(EarmarkMoving, {
        source: "src/Account/EarmarkMoving.decision.ts",
        opaque: [
          earliestToday,
          latestToday,
          withPastEntry,
          withReversal,
          withHeld,
          isClosedIn,
          isUsedIn,
          heldFor,
          heldWith,
          withAccount,
          isOn,
          withParts,
          leftAfter,
          madeBy,
          changeIn,
          partOfUser,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(16);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  1_800_000,
);
