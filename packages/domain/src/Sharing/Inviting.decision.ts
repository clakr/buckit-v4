import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentEmail } from "../CurrentEmail.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { emailKey, isEmail } from "../Email.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { recorded } from "../recorded.ts";
import {
  AlreadyInvited,
  AlreadyMember,
  InvalidEmail,
  InviteMember,
  OwnEmail,
} from "./InviteMember.command.ts";
import { MemberInvited } from "./MemberInvited.event.ts";
import { hasMember, isInvited } from "./members.ts";
import {
  sharedAccountNamedBy,
  sharedBucketNamedBy,
  sharedGoalNamedBy,
  sharedThingOf,
} from "./sharedThing.ts";
import { ownThing } from "./things.ts";

export class Inviting extends Domain.Decision(InviteMember, {
  reads: { accounts: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: InviteMember) => ({
    accounts: sharedAccountNamedBy(cmd),
    buckets: sharedBucketNamedBy(cmd),
    goals: sharedGoalNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ accounts, buckets, goals }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const own = ownThing({ accounts, buckets, goals }, userId);
    if (own._tag !== "Open" && own._tag !== "Achieved") return yield* own;
    const email = emailKey(cmd.email);
    if (!isEmail(email)) return yield* new InvalidEmail({ email: cmd.email });
    if (email === (yield* CurrentEmail)) return yield* new OwnEmail();
    if (hasMember(own, email)) return yield* new AlreadyMember({ email });
    if (isInvited(own, email)) return yield* new AlreadyInvited({ email });
    const invited = new MemberInvited({ ...sharedThingOf(cmd), email, userId, agentId });
    return [
      ...accounts.map((one) => one.record(invited)),
      ...buckets.map((one) => one.record(invited)),
      ...goals.map((one) => one.record(invited)),
    ];
  }),
  reply: (_, events) => {
    const invited = recorded(events, "MemberInvited");
    return {
      command: "InviteMember",
      input: { ...sharedThingOf(invited), email: invited.email },
    };
  },
  transitions: {
    OnlyTheOwnerInvites: Effect.fn(function* ({ before }) {
      const userId = yield* CurrentUser;
      const things = [...before.accounts, ...before.buckets, ...before.goals];
      return (
        things.length === 1 && things.every((one) => "ownerId" in one && one.ownerId === userId)
      );
    }),
  },
}) {}
