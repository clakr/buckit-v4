import { ownBucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { ownGoal, ownOpenGoal } from "../Goal/Goal.aggregate.ts";
import type { GoalId } from "../Goal/Goal.id.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import type { Purpose } from "../Purpose.ts";
import type { UserId } from "../User.id.ts";

/** What a decision reads for a purpose: the one bucket or goal it names, and nothing otherwise. */
export const bucketNamedBy = ({ bucketId, goalId }: Purpose): ReadonlyArray<BucketId> =>
  bucketId === undefined || goalId !== undefined ? [] : [bucketId];
export const goalNamedBy = ({ bucketId, goalId }: Purpose): ReadonlyArray<GoalId> =>
  goalId === undefined || bucketId !== undefined ? [] : [goalId];

/** The bucket or the goal that a decision read for a purpose. */
interface Read {
  readonly buckets: ReadonlyArray<{
    readonly id: BucketId;
    readonly state: Parameters<typeof ownBucket>[0];
  }>;
  readonly goals: ReadonlyArray<{
    readonly id: GoalId;
    readonly state: Parameters<typeof ownGoal>[0];
  }>;
}

/** The user's own purpose that can hold money, or why they have none here. */
export const ownPurpose = ({ buckets: [bucket], goals: [goal] }: Read, userId: UserId) => {
  if (bucket !== undefined) return ownBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOnePurpose() : ownGoal(goal.state, goal.id, userId);
};

/** The user's own purpose that takes new earmarks, or why they have none here. */
export const ownOpenPurpose = ({ buckets: [bucket], goals: [goal] }: Read, userId: UserId) => {
  if (bucket !== undefined) return ownBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOnePurpose() : ownOpenGoal(goal.state, goal.id, userId);
};
