import type * as Projection from "@alchemy.run/domain/Projection";
import * as Context from "effect/Context";
import type * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import { AccountId } from "./Account.id.ts";
import { EarmarkChange } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";
import { OtherSide } from "./otherSide.ts";

export const AccountEntry = Schema.Struct({
  entryId: EntryId,
  accountId: AccountId,
  kind: Schema.Literals([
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
  ]),
  amount: Amount.annotate({
    description:
      "In the currency's smallest unit. For a reversal or a reconciliation, it is above zero when it raised the balance and below when it lowered it. An earmark, a release or an earmark move leaves the balance alone.",
  }),
  earmark: Schema.optionalKey(EarmarkChange).annotate({
    description:
      "What the entry did to a bucket: above zero when it set money aside, below when it took some back.",
  }),
  otherEarmark: Schema.optionalKey(EarmarkChange).annotate({
    description:
      "What the entry did to a second bucket, for an earmark move or the reversal of one: there, `earmark` is the bucket the money moved to and this the one it came from.",
  }),
  otherSide: Schema.optionalKey(OtherSide).annotate({
    description: "For a transfer or the reversal of one, its entry on the other account.",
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

type Runtime = Effect.Services<ReturnType<Projection.Handler<never>>>;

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
