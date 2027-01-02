import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { GoalId } from "../Goal/Goal.id.ts";

/** What can be shared: one of the three. */
export const sharedThingFields = {
  accountId: Schema.optionalKey(AccountId),
  bucketId: Schema.optionalKey(BucketId),
  goalId: Schema.optionalKey(GoalId),
};

export interface SharedThing {
  readonly accountId?: AccountId;
  readonly bucketId?: BucketId;
  readonly goalId?: GoalId;
}

/** The thing with these IDs, without whatever else it came with. */
export const sharedThingOf = ({ accountId, bucketId, goalId }: SharedThing): SharedThing => ({
  ...(accountId === undefined ? {} : { accountId }),
  ...(bucketId === undefined ? {} : { bucketId }),
  ...(goalId === undefined ? {} : { goalId }),
});

const isOne = (thing: SharedThing): boolean => Object.keys(sharedThingOf(thing)).length === 1;

/** What a decision reads for a shared thing: the one it names, and nothing when it isn't one. */
export const sharedAccountNamedBy = (thing: SharedThing): ReadonlyArray<AccountId> =>
  isOne(thing) && thing.accountId !== undefined ? [thing.accountId] : [];
export const sharedBucketNamedBy = (thing: SharedThing): ReadonlyArray<BucketId> =>
  isOne(thing) && thing.bucketId !== undefined ? [thing.bucketId] : [];
export const sharedGoalNamedBy = (thing: SharedThing): ReadonlyArray<GoalId> =>
  isOne(thing) && thing.goalId !== undefined ? [thing.goalId] : [];

export const isSameThing = (one: SharedThing, other: SharedThing): boolean =>
  one.accountId === other.accountId &&
  one.bucketId === other.bucketId &&
  one.goalId === other.goalId;
