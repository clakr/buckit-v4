import { Link } from "@tanstack/react-router";
import { titled } from "@/lib/activity";
import { nameWithOwner } from "@/lib/people";
import type { Bucket, Goal } from "@/lib/queries";

/** The buckets and goals that the user is on, to find out who owns them. */
export interface KnownPurposes {
  readonly buckets: ReadonlyArray<Pick<Bucket, "bucketId" | "people">>;
  readonly goals: ReadonlyArray<Pick<Goal, "goalId" | "people">>;
  readonly userId: string;
}

/** A bucket or goal with its owner, and a link to its page unless it is private. */
export function PurposeLink({
  purpose,
  buckets,
  goals,
  userId,
}: KnownPurposes & { readonly purpose: Parameters<typeof titled>[0] }) {
  const { name, bucketId, goalId } = purpose;
  const title = titled(purpose);
  if (name !== undefined && bucketId !== undefined) {
    const people = buckets.find((bucket) => bucket.bucketId === bucketId)?.people;
    return (
      <Link to="/buckets/$bucketId" params={{ bucketId }}>
        {nameWithOwner(title, people, userId)}
      </Link>
    );
  }
  if (name !== undefined && goalId !== undefined) {
    const people = goals.find((goal) => goal.goalId === goalId)?.people;
    return (
      <Link to="/goals/$goalId" params={{ goalId }}>
        {nameWithOwner(title, people, userId)}
      </Link>
    );
  }
  return title;
}
