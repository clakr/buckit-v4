import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { emailKey } from "../Email.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { recorded } from "../recorded.ts";
import { CancelInvitation } from "./CancelInvitation.command.ts";
import { InvitationCancelled } from "./InvitationCancelled.event.ts";
import { InvitationNotFound } from "./InvitationNotFound.rejection.ts";
import { isInvited } from "./members.ts";
import {
  sharedAccountNamedBy,
  sharedBucketNamedBy,
  sharedGoalNamedBy,
  sharedThingOf,
} from "./sharedThing.ts";
import { ownThing } from "./things.ts";

export class InvitationCancelling extends Domain.Decision(CancelInvitation, {
  reads: { accounts: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: CancelInvitation) => ({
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
    if (!isInvited(own, email)) return yield* new InvitationNotFound();
    const cancelled = new InvitationCancelled({ ...sharedThingOf(cmd), email, userId, agentId });
    return [
      ...accounts.map((one) => one.record(cancelled)),
      ...buckets.map((one) => one.record(cancelled)),
      ...goals.map((one) => one.record(cancelled)),
    ];
  }),
  reply: (_, events) => {
    const cancelled = recorded(events, "InvitationCancelled");
    return {
      command: "CancelInvitation",
      input: { ...sharedThingOf(cancelled), email: cancelled.email },
    };
  },
  transitions: {
    OnlyTheOwnerCancelsAnInvitation: Effect.fn(function* ({ before }) {
      const userId = yield* CurrentUser;
      const things = [...before.accounts, ...before.buckets, ...before.goals];
      return (
        things.length === 1 && things.every((one) => "ownerId" in one && one.ownerId === userId)
      );
    }),
  },
}) {}
