import { usableBucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { usableGoal, usableOpenGoal } from "../Goal/Goal.aggregate.ts";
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
    readonly state: Parameters<typeof usableBucket>[0];
  }>;
  readonly goals: ReadonlyArray<{
    readonly id: GoalId;
    readonly state: Parameters<typeof usableGoal>[0];
  }>;
}

/** The purpose that the user is on and that can hold money, or why they have none here. */
export const usablePurpose = ({ buckets: [bucket], goals: [goal] }: Read, userId: UserId) => {
  if (bucket !== undefined) return usableBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOnePurpose() : usableGoal(goal.state, goal.id, userId);
};

/** The purpose that the user is on and that takes new earmarks, or why they have none here. */
export const usableOpenPurpose = ({ buckets: [bucket], goals: [goal] }: Read, userId: UserId) => {
  if (bucket !== undefined) return usableBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOnePurpose() : usableOpenGoal(goal.state, goal.id, userId);
};
