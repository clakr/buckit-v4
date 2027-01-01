import * as Schema from "effect/Schema";
import { BucketId } from "./Bucket/Bucket.id.ts";
import { GoalId } from "./Goal/Goal.id.ts";

/** What an earmark is for: one of the two. */
export const purposeFields = {
  bucketId: Schema.optionalKey(BucketId),
  goalId: Schema.optionalKey(GoalId),
};

export interface Purpose {
  readonly bucketId?: BucketId;
  readonly goalId?: GoalId;
}

/** The purpose with these IDs, without whatever else it came with. */
export const purposeOf = ({
  bucketId,
  goalId,
}: {
  readonly bucketId?: BucketId | undefined;
  readonly goalId?: GoalId | undefined;
}): Purpose => ({
  ...(bucketId === undefined ? {} : { bucketId }),
  ...(goalId === undefined ? {} : { goalId }),
});

export const isNoPurpose = ({ bucketId, goalId }: Purpose): boolean =>
  bucketId === undefined && goalId === undefined;

export const isTwoPurposes = ({ bucketId, goalId }: Purpose): boolean =>
  bucketId !== undefined && goalId !== undefined;

export const isSamePurpose = (one: Purpose, other: Purpose): boolean =>
  one.bucketId === other.bucketId && one.goalId === other.goalId;

/**
 * A purpose as one text, for an account to keep what it holds by. A bucket's is its ID alone,
 * because accounts stored before there were goals have that.
 */
export const PurposeKey = Schema.String.pipe(Schema.brand("PurposeKey"));
export type PurposeKey = typeof PurposeKey.Type;

const goalPrefix = "goal:";

export const purposeKey = ({ bucketId, goalId }: Purpose): PurposeKey =>
  PurposeKey.make(goalId === undefined ? (bucketId ?? "") : `${goalPrefix}${goalId}`);

export const purposeWithKey = (key: PurposeKey): Purpose =>
  key.startsWith(goalPrefix)
    ? { goalId: GoalId.make(key.slice(goalPrefix.length)) }
    : { bucketId: BucketId.make(key) };
