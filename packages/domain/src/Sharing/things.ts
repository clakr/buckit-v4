import { ownAccount, usableAccount } from "../Account/Account.aggregate.ts";
import type { AccountId } from "../Account/Account.id.ts";
import { ownBucket, usableBucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { ownGoal, usableGoal } from "../Goal/Goal.aggregate.ts";
import type { GoalId } from "../Goal/Goal.id.ts";
import type { UserId } from "../User.id.ts";
import { InvitationNotFound } from "./InvitationNotFound.rejection.ts";
import { isInvited } from "./members.ts";
import { NotOneThing } from "./NotOneThing.rejection.ts";

interface Read<Id, State> {
  readonly id: Id;
  readonly state: State;
}

/** What a decision read for the thing that is shared: a list of one, and two that are empty. */
interface ReadThing {
  readonly accounts: ReadonlyArray<Read<AccountId, Parameters<typeof ownAccount>[0]>>;
  readonly buckets: ReadonlyArray<Read<BucketId, Parameters<typeof ownBucket>[0]>>;
  readonly goals: ReadonlyArray<Read<GoalId, Parameters<typeof ownGoal>[0]>>;
}

/** The user's own thing that hasn't ended, or why they have none here. */
export const ownThing = (
  { accounts: [account], buckets: [bucket], goals: [goal] }: ReadThing,
  userId: UserId,
) => {
  if (account !== undefined) return ownAccount(account.state, account.id, userId);
  if (bucket !== undefined) return ownBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOneThing() : ownGoal(goal.state, goal.id, userId);
};

/** The thing that the user is on and that hasn't ended, or why there is none here. */
export const usableThing = (
  { accounts: [account], buckets: [bucket], goals: [goal] }: ReadThing,
  userId: UserId,
) => {
  if (account !== undefined) return usableAccount(account.state, account.id, userId);
  if (bucket !== undefined) return usableBucket(bucket.state, bucket.id, userId);
  return goal === undefined ? new NotOneThing() : usableGoal(goal.state, goal.id, userId);
};

/** The thing that this address has an invitation to, or why there is none. */
export const invitedThing = (
  { accounts: [account], buckets: [bucket], goals: [goal] }: ReadThing,
  email: string,
) => {
  const thing = account ?? bucket ?? goal;
  if (thing === undefined) return new NotOneThing();
  const { state } = thing;
  return (state._tag === "Open" || state._tag === "Achieved") && isInvited(state, email)
    ? state
    : new InvitationNotFound();
};
