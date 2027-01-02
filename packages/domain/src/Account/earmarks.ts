import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { GoalId } from "../Goal/Goal.id.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { sumOf } from "../perCurrency.ts";
import {
  type Purpose,
  purposeFields,
  PurposeKey,
  purposeKey,
  purposeOf,
  purposeWithKey,
} from "../Purpose.ts";
import type { UserId } from "../User.id.ts";
import { partsBy, partsField, partsReversed } from "./parts.ts";

/** What each bucket and goal holds in one account. One that holds nothing there is left out. */
export const Earmarks = Schema.HashMap(PurposeKey, Amount);
export type Earmarks = typeof Earmarks.Type;

/** What one bucket or goal holds in an account. */
export const HeldEarmark = Schema.Struct({ ...purposeFields, amount: Amount });

export const heldEarmarks = (earmarks: Earmarks): ReadonlyArray<typeof HeldEarmark.Type> =>
  Array.from(earmarks, ([key, amount]) => ({ ...purposeWithKey(key), amount }));

/** The closed buckets and abandoned goals that an account ever held money for. */
export const ClosedPurposes = Schema.Array(PurposeKey);

export const isClosedIn = (closed: typeof ClosedPurposes.Type, purpose: Purpose): boolean =>
  closed.includes(purposeKey(purpose));

export const withClosed = (closed: typeof ClosedPurposes.Type, purpose: Purpose) => [
  ...closed,
  purposeKey(purpose),
];

/** What nobody on the account is on any more, after an entry. Setting money aside takes it off. */
export const leftAfter = (
  left: typeof ClosedPurposes.Type,
  changed: Purpose & { readonly change: number },
) => (changed.change > 0 ? left.filter((key) => key !== purposeKey(changed)) : left);

/** Why nothing can be taken from this purpose in the account, if its bucket is closed or its goal abandoned. */
export const closedRefusal = (closed: typeof ClosedPurposes.Type, purpose: Purpose) => {
  if (!isClosedIn(closed, purpose)) return undefined;
  const { bucketId, goalId } = purpose;
  if (goalId !== undefined) return new GoalIsAbandoned({ goalId });
  return bucketId === undefined ? undefined : new BucketIsClosed({ bucketId });
};

/** What an entry that changed a bucket or goal leaves set aside in the account. */
export const earmarkedFields = {
  heldAfter: Amount.annotate({
    description: "What the bucket or goal then holds in this account.",
  }),
  earmarkedAfter: Amount.annotate({
    description: "What all buckets and goals then hold in this account.",
  }),
};

/** What an entry did to what a bucket or goal holds: above zero when it set money aside. */
export const EarmarkChange = Schema.Struct({ ...purposeFields, change: Amount, ...partsField });

/** That change as an account remembers it: for exactly one bucket or one goal. */
export const PastChange = Schema.Union([
  Schema.Struct({ bucketId: BucketId, change: Amount, ...partsField }),
  Schema.Struct({ goalId: GoalId, change: Amount, ...partsField }),
]);

/** A change that may say that it has no parts of others, where a stored one leaves them out. */
export type GivenChange = Omit<typeof EarmarkChange.Type, "parts"> & {
  readonly parts?: (typeof EarmarkChange.Type)["parts"] | undefined;
};

/** Whose parts of an earmark were changed, when it is said. */
export const changedParts = ({ parts }: Pick<GivenChange, "parts">) =>
  parts === undefined ? {} : { parts };

export const changeIn = ({
  bucketId,
  goalId,
  change,
  ...rest
}: GivenChange): typeof PastChange.Type => {
  const changed = { change, ...changedParts(rest) };
  if (goalId !== undefined) return { goalId, ...changed };
  if (bucketId !== undefined) return { bucketId, ...changed };
  throw new Error("An earmark is for a bucket or a goal");
};

/** What an entry did to a bucket or goal, and what that leaves set aside. */
export const EarmarkOutcome = Schema.Struct({ ...EarmarkChange.fields, ...earmarkedFields });

/** What an entry leaves in its account and, for some, in one purpose or two. */
export interface EntryOutcome {
  readonly balanceAfter: number;
  readonly earmark?: typeof EarmarkOutcome.Type;
  readonly otherEarmark?: typeof EarmarkOutcome.Type;
}

export const notTakenBack = Amount.annotate({
  description:
    "How much of the reversed entry's earmark couldn't be taken back, because the bucket or goal no longer held it.",
});

/** What a reversal did to a bucket or goal. */
export const EarmarkReversal = Schema.Struct({ ...EarmarkOutcome.fields, notTakenBack });

export const heldFor = (earmarks: Earmarks, purpose: Purpose): number =>
  Option.getOrElse(HashMap.get(earmarks, purposeKey(purpose)), () => 0);

export const withHeld = (earmarks: Earmarks, purpose: Purpose, held: number): Earmarks =>
  held === 0
    ? HashMap.remove(earmarks, purposeKey(purpose))
    : HashMap.set(earmarks, purposeKey(purpose), held);

/** What a bucket or goal holds after a change to it. */
export const heldWith = (earmarks: Earmarks, changed: typeof EarmarkChange.Type): number =>
  heldFor(earmarks, changed) + changed.change;

/** What a change to a bucket or goal leaves set aside in the account. */
export const outcomeOf = (
  account: { readonly earmarks: Earmarks; readonly earmarked: number },
  changed: typeof EarmarkChange.Type,
) => ({
  ...purposeOf(changed),
  change: changed.change,
  ...changedParts(changed),
  heldAfter: heldWith(account.earmarks, changed),
  earmarkedAfter: account.earmarked + changed.change,
});

/**
 * What reversing a change to a bucket or goal does to it: what the change took goes back in full,
 * and of what it added, only what is still held is taken back. One that has ended, or that nobody on the account
 * is on any more, gets nothing back.
 * Each user's part is reversed by itself, so nobody's is taken for someone else's.
 */
export const reversalOf = (
  account: Parameters<typeof partsReversed>[0] & {
    readonly earmarks: Earmarks;
    readonly closedBuckets: typeof ClosedPurposes.Type;
    readonly left: typeof ClosedPurposes.Type;
  },
  changed: typeof EarmarkChange.Type,
  { madeBy, reversedBy }: { readonly madeBy: UserId; readonly reversedBy: UserId },
) => {
  const wanted = 0 - changed.change;
  const held = heldFor(account.earmarks, changed);
  const parts =
    isClosedIn(account.closedBuckets, changed) || isClosedIn(account.left, changed)
      ? []
      : partsReversed(
          account,
          changed,
          held,
          changed.parts ?? [{ userId: madeBy, change: changed.change }],
        );
  const reversed = sumOf(parts.map(({ change }) => change));
  return {
    ...purposeOf(changed),
    change: reversed,
    isOwn: partsBy(parts, reversedBy).parts === undefined,
    parts: parts.filter(({ change }) => change !== 0),
    notTakenBack: Math.max(reversed - wanted, 0),
    heldAfter: held + reversed,
  };
};
