import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Account } from "../Account/Account.aggregate.ts";
import type { AccountId } from "../Account/Account.id.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import type { GoalId } from "../Goal/Goal.id.ts";
import { UserId } from "../User.id.ts";
import { isSameThing, type SharedThing, sharedThingFields, sharedThingOf } from "./sharedThing.ts";

const Membership = Schema.Struct({ ...sharedThingFields, isMember: Schema.Boolean });
const MembershipList = Schema.Array(Membership);
type Known = typeof MembershipList.Type;

const without = (known: Known, thing: SharedThing): Known =>
  known.filter((one) => !isSameThing(one, thing));

const withMembership = (known: Known, thing: SharedThing, isMember: boolean): Known => [
  ...without(known, thing),
  { ...sharedThingOf(thing), isMember },
];

/**
 * Everything that a user was ever a member of, and whether they are one now. What they came to own
 * is left out, because their own things are listed by themselves. For a thing that they handed over,
 * that list goes stale, so what is said here comes first.
 */
export class Memberships extends Domain.View("Memberships", {
  from: [Account, Bucket, Goal],
  key: UserId,
  keyOf: {
    MemberJoined: ({ event }) => event.userId,
    MemberLeft: ({ event }) => event.memberId,
    OwnershipHandedOver: {
      newOwner: ({ event }) => event.ownerId,
      formerOwner: ({ event }) => event.formerOwner.userId,
    },
  },
  state: MembershipList,
  initial: [],
  evolve: {
    MemberJoined: (known, event) => withMembership(known, event, true),
    MemberLeft: (known, event) => withMembership(known, event, false),
    OwnershipHandedOver: {
      newOwner: (known, event) => without(known, event),
      formerOwner: (known, event) => withMembership(known, event, true),
    },
  },
}) {}

/** What the user is a member of now, and what their list of own things can be wrong about. */
export const membershipsIn = (known: Known) => {
  const now = known.filter(({ isMember }) => isMember);
  return {
    accountIds: now.flatMap(({ accountId }): ReadonlyArray<AccountId> =>
      accountId === undefined ? [] : [accountId],
    ),
    bucketIds: now.flatMap(({ bucketId }): ReadonlyArray<BucketId> =>
      bucketId === undefined ? [] : [bucketId],
    ),
    goalIds: now.flatMap(({ goalId }): ReadonlyArray<GoalId> =>
      goalId === undefined ? [] : [goalId],
    ),
    isKnown: (thing: SharedThing) => known.some((one) => isSameThing(one, thing)),
  };
};
