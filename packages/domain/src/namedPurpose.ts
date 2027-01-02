import * as Schema from "effect/Schema";
import type { NamedBucket } from "./Bucket/NamedBucket.ts";
import type { NamedGoal } from "./Goal/NamedGoal.ts";
import { byName } from "./Name.ts";
import { type Purpose, purposeFields, purposeOf } from "./Purpose.ts";

export const privateField = Schema.optionalKey(Schema.Literal(true)).annotate({
  description: "True, and without a name, when it isn't shared with the user.",
});

export const NamedPurpose = Schema.Struct({
  ...purposeFields,
  name: Schema.optionalKey(Schema.String),
  private: privateField,
});

/** In alphabetical order, with the private ones last. */
export const byPurposeName = (
  a: Pick<typeof NamedPurpose.Type, "name">,
  b: Pick<typeof NamedPurpose.Type, "name">,
): number => {
  if (a.name === undefined || b.name === undefined) {
    return Number(a.name === undefined) - Number(b.name === undefined);
  }
  return byName({ name: a.name }, { name: b.name });
};

/** The buckets and goals that the user is on, to find names in. */
export interface UsablePurposes {
  readonly buckets: ReadonlyArray<typeof NamedBucket.Type>;
  readonly goals: ReadonlyArray<typeof NamedGoal.Type>;
}

export const namedPurpose = (
  purpose: Purpose,
  { buckets, goals }: UsablePurposes,
): typeof NamedPurpose.Type => {
  const named =
    purpose.goalId === undefined
      ? buckets.find(({ bucketId }) => bucketId === purpose.bucketId)
      : goals.find(({ goalId }) => goalId === purpose.goalId);
  return {
    ...purposeOf(purpose),
    ...(named === undefined ? { private: true as const } : { name: named.name }),
  };
};
