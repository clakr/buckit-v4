import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { EarmarkMoving } from "../src/Account/EarmarkMoving.decision.ts";
import { isClosedIn, withHeld } from "../src/Account/earmarks.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { isUsedIn, withAccount } from "../src/Bucket/Bucket.aggregate.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";

// A move looks up what both buckets hold, which the prover tries with up to two buckets.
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
          withAccount,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(13);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  600_000,
);
