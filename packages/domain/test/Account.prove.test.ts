import * as Prove from "@alchemy.run/domain/Prove";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { expect, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { Account } from "../src/Account/Account.aggregate.ts";
import { AccountOpening } from "../src/Account/AccountOpening.decision.ts";
import { withPastEntry, withReversal } from "../src/Account/pastEntries.ts";
import { decimalsOf, isCurrency } from "../src/Currency.ts";

const proving = Prove.report(Account, {
  source: "src/Account/Account.aggregate.ts",
  decisions: [{ decision: AccountOpening, source: "src/Account/AccountOpening.decision.ts" }],
  opaque: [decimalsOf, isCurrency, withPastEntry, withReversal],
});

// The prover tries a map from the state with up to two entries. Only a reversal looks inside one, so
// its rules are checked that far, and everything else is proved for any number of entries.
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
          verdict._tag === "Proved" || (command === "ReverseEntry" && verdict._tag === "Bounded"),
      );
      expect(kept, Prove.render(report)).toBe(true);
      expect(report.commands).toHaveLength(5);
      expect(report.transitions).toHaveLength(5);
      expect(report.initial).toBe(true);
      expect(report.outside).toEqual([]);
      for (const { accepted, dies } of report.commands) {
        expect(accepted).not.toBe(false);
        expect(dies).toBeUndefined();
      }
    }).pipe(Effect.provide(NodeServices.layer)),
  120_000,
);
