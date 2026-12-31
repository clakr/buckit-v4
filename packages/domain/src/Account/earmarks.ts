import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";

/** What each bucket holds in one account. A bucket that holds nothing there is left out. */
export const Earmarks = Schema.HashMap(BucketId, Amount);
type Earmarks = typeof Earmarks.Type;

/** What one bucket holds in an account. */
export const HeldEarmark = Schema.Struct({ bucketId: BucketId, amount: Amount });

export const heldEarmarks = (earmarks: Earmarks): ReadonlyArray<typeof HeldEarmark.Type> =>
  Array.from(earmarks, ([bucketId, amount]) => ({ bucketId, amount }));

/** The closed buckets that an account ever held money for. */
export const ClosedBuckets = Schema.Array(BucketId);

export const isClosedIn = (closed: typeof ClosedBuckets.Type, bucketId: BucketId): boolean =>
  closed.includes(bucketId);

export const withClosed = (closed: typeof ClosedBuckets.Type, bucketId: BucketId) => [
  ...closed,
  bucketId,
];

/** What an entry that changed a bucket leaves set aside in the account. */
export const earmarkedFields = {
  heldAfter: Amount.annotate({ description: "What the bucket then holds in this account." }),
  earmarkedAfter: Amount.annotate({ description: "What all buckets then hold in this account." }),
};

/** What an entry did to what a bucket holds: above zero when it set money aside. */
export const EarmarkChange = Schema.Struct({ bucketId: BucketId, change: Amount });

/** What an entry did to a bucket, and what that leaves set aside. */
export const EarmarkOutcome = Schema.Struct({ ...EarmarkChange.fields, ...earmarkedFields });

/** What an entry leaves in its account and, for some, in one bucket or two. */
export interface EntryOutcome {
  readonly balanceAfter: number;
  readonly earmark?: typeof EarmarkOutcome.Type;
  readonly otherEarmark?: typeof EarmarkOutcome.Type;
}

export const notTakenBack = Amount.annotate({
  description:
    "How much of the reversed entry's earmark couldn't be taken back, because the bucket no longer held it.",
});

/** What a reversal did to a bucket. */
export const EarmarkReversal = Schema.Struct({ ...EarmarkOutcome.fields, notTakenBack });

export const heldFor = (earmarks: Earmarks, bucketId: BucketId): number =>
  Option.getOrElse(HashMap.get(earmarks, bucketId), () => 0);

export const withHeld = (earmarks: Earmarks, bucketId: BucketId, held: number): Earmarks =>
  held === 0 ? HashMap.remove(earmarks, bucketId) : HashMap.set(earmarks, bucketId, held);

/** What a bucket holds after a change to it. */
export const heldWith = (
  earmarks: Earmarks,
  { bucketId, change }: typeof EarmarkChange.Type,
): number => heldFor(earmarks, bucketId) + change;

/** What a change to a bucket leaves set aside in the account. */
export const outcomeOf = (
  account: { readonly earmarks: Earmarks; readonly earmarked: number },
  { bucketId, change }: typeof EarmarkChange.Type,
) => ({
  bucketId,
  change,
  heldAfter: heldWith(account.earmarks, { bucketId, change }),
  earmarkedAfter: account.earmarked + change,
});

/**
 * What reversing a change to a bucket does to it: what the change took goes back in full, and of
 * what it added, only what the bucket still holds is taken back. A closed bucket gets nothing back.
 */
export const reversalOf = (
  account: { readonly earmarks: Earmarks; readonly closedBuckets: typeof ClosedBuckets.Type },
  { bucketId, change }: typeof EarmarkChange.Type,
) => {
  const wanted = 0 - change;
  const held = heldFor(account.earmarks, bucketId);
  const reversed = isClosedIn(account.closedBuckets, bucketId) ? 0 : Math.max(wanted, 0 - held);
  return {
    bucketId,
    change: reversed,
    notTakenBack: Math.max(reversed - wanted, 0),
    heldAfter: held + reversed,
  };
};
