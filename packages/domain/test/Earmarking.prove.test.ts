import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { Earmarking } from "../src/Account/Earmarking.decision.ts";
import { withHeld } from "../src/Account/earmarks.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { isUsedIn, withAccount } from "../src/Bucket/Bucket.aggregate.ts";
import { earliestToday, latestToday } from "../src/CalendarDate.ts";

// An earmark adds to what its bucket already holds, which the prover tries with up to two buckets.
// It can't be a second decision in the account's own proof: there, the prover doesn't find it.
it.effect(
  "earmarking always keeps its rules and the account's",
  () =>
    Effect.gen(function* () {
      const report = yield* Prove.decisionReport(Earmarking, {
        source: "src/Account/Earmarking.decision.ts",
        opaque: [
          earliestToday,
          latestToday,
          withPastEntry,
          withReversal,
          withHeld,
          isUsedIn,
          withAccount,
        ],
      });
      const verdicts = [report.schema, ...report.rules.map(({ verdict }) => verdict)];
      const kept = verdicts.every(({ _tag }) => _tag === "Proved" || _tag === "Bounded");
      expect(kept, Prove.renderDecision(report)).toBe(true);
      expect(report.rules).toHaveLength(12);
      expect(report.accepted).not.toBe(false);
      expect(report.dies).toBeUndefined();
    }).pipe(Effect.provide(NodeServices.layer)),
  600_000,
);
