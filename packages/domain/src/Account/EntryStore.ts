import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { DistributedPayment, percentTaken } from "../Distribution/lines.ts";
import { DistributionPlanId } from "../DistributionPlan/DistributionPlan.id.ts";
import { entryFields } from "../Entry.ts";
import type { Runtime } from "../Runtime.ts";
import { AccountId } from "./Account.id.ts";
import { DebtSide } from "./debtSide.ts";
import { EarmarkChange } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";
import { OtherSide } from "./otherSide.ts";

export const entryKinds = [
  "openingBalance",
  "moneyIn",
  "moneyOut",
  "transferOut",
  "transferIn",
  "reversal",
  "reconciliation",
  "earmark",
  "release",
  "earmarkMove",
  "distribution",
] as const;

/** What a distribution, or the reversal of one, did to one bucket or goal. */
export const DistributionChange = Schema.Struct({
  ...EarmarkChange.fields,
  percent: percentTaken,
});

/** What a distribution did, or what reversing it took back. */
export const DistributionLines = Schema.Struct({
  planId: Schema.optionalKey(DistributionPlanId).annotate({
    description: "The plan it used. Left out when its lines were given just for it.",
  }),
  earmarks: Schema.Array(DistributionChange),
  debts: Schema.Array(DistributedPayment),
});

export const AccountEntry = Schema.Struct({
  entryId: EntryId,
  accountId: AccountId,
  kind: Schema.Literals(entryKinds),
  amount: Amount.annotate({
    description:
      "In the currency's smallest unit. For a reversal or a reconciliation, it is above zero when it raised the balance and below when it lowered it. An earmark, a release or an earmark move leaves the balance alone. For a distribution, it is the full amount that was split: only its payments on debts left the account.",
  }),
  earmark: Schema.optionalKey(EarmarkChange).annotate({
    description:
      "What the entry did to a bucket or goal: above zero when it set money aside, below when it took some back.",
  }),
  otherEarmark: Schema.optionalKey(EarmarkChange).annotate({
    description:
      "What the entry did to a second bucket or goal, for an earmark move or the reversal of one: there, `earmark` is the one the money moved to and this is where it came from.",
  }),
  otherSide: Schema.optionalKey(OtherSide).annotate({
    description: "For a transfer or the reversal of one, its entry on the other account.",
  }),
  debt: Schema.optionalKey(DebtSide).annotate({
    description:
      "For money lent, borrowed or paid back, or the reversal of that, the debt and its own entry. Reverse it with reverse_debt_entry.",
  }),
  distribution: Schema.optionalKey(DistributionLines).annotate({
    description:
      "For a distribution or the reversal of one, what it did to buckets, goals and debts. Reverse it with reverse_distribution.",
  }),
  reverses: Schema.optionalKey(EntryId).annotate({
    description: "The ID of the entry that a reversal cancels.",
  }),
  recordedAt: Schema.String,
  ...entryFields,
});

/** Where an entry sits among its account's entries, newest first: by date, then by place. */
export interface EntryPosition {
  readonly date: string;
  /** The entry's place in the order its account recorded them, from 1. */
  readonly place: number;
}

export interface StoredEntry extends EntryPosition {
  readonly entry: typeof AccountEntry.Type;
}

/** Holds every account's entries so that they can be read by date. */
export class EntryStore extends Context.Service<
  EntryStore,
  {
    /** Storing the same entry again changes nothing. */
    readonly store: (entries: ReadonlyArray<StoredEntry>) => Effect.Effect<void, never, Runtime>;
    /** An account's entries, newest first, starting after a position. */
    readonly newestFirst: (
      accountId: AccountId,
      after: EntryPosition | undefined,
      take: number,
    ) => Effect.Effect<ReadonlyArray<StoredEntry>, never, Runtime>;
  }
>()("Buckit/EntryStore") {}
