import * as Schema from "effect/Schema";
import type { NamedBucket } from "./Bucket/NamedBucket.ts";
import type { NamedGoal } from "./Goal/NamedGoal.ts";
import { type Purpose, purposeFields, purposeKey, purposeOf } from "./Purpose.ts";

export const NamedPurpose = Schema.Struct({ ...purposeFields, name: Schema.String });

/** The user's own buckets and goals, to find names in. */
export interface OwnPurposes {
  readonly buckets: ReadonlyArray<typeof NamedBucket.Type>;
  readonly goals: ReadonlyArray<typeof NamedGoal.Type>;
}

export const namedPurpose = (
  purpose: Purpose,
  { buckets, goals }: OwnPurposes,
): typeof NamedPurpose.Type => {
  const named =
    purpose.goalId === undefined
      ? buckets.find(({ bucketId }) => bucketId === purpose.bucketId)
      : goals.find(({ goalId }) => goalId === purpose.goalId);
  // The ID stands in for a name that hasn't reached its view yet.
  const name = named?.name ?? purpose.goalId ?? purpose.bucketId ?? purposeKey(purpose);
  return { ...purposeOf(purpose), name };
};
