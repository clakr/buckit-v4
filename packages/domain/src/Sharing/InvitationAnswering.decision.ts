import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentEmail } from "../CurrentEmail.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { recorded } from "../recorded.ts";
import { AnswerInvitation } from "./AnswerInvitation.command.ts";
import { InvitationDeclined } from "./InvitationDeclined.event.ts";
import { AlreadyMember } from "./InviteMember.command.ts";
import { MemberJoined } from "./MemberJoined.event.ts";
import { isOn } from "./members.ts";
import {
  sharedAccountNamedBy,
  sharedBucketNamedBy,
  sharedGoalNamedBy,
  sharedThingOf,
} from "./sharedThing.ts";
import { invitedThing } from "./things.ts";

export class InvitationAnswering extends Domain.Decision(AnswerInvitation, {
  reads: { accounts: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: AnswerInvitation) => ({
    accounts: sharedAccountNamedBy(cmd),
    buckets: sharedBucketNamedBy(cmd),
    goals: sharedGoalNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ accounts, buckets, goals }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const email = yield* CurrentEmail;
    const thing = invitedThing({ accounts, buckets, goals }, email);
    if (thing._tag !== "Open" && thing._tag !== "Achieved") return yield* thing;
    // Someone can be on it already with another address, and then has nothing to join.
    if (cmd.accept && isOn(thing, userId)) return yield* new AlreadyMember({ email });
    const fields = { ...sharedThingOf(cmd), email, userId, agentId };
    const answered = cmd.accept ? new MemberJoined(fields) : new InvitationDeclined(fields);
    return [
      ...accounts.map((one) => one.record(answered)),
      ...buckets.map((one) => one.record(answered)),
      ...goals.map((one) => one.record(answered)),
    ];
  }),
  reply: (_, events) => {
    const accept = events.some(({ _tag }) => _tag === "MemberJoined");
    const answered = recorded(events, accept ? "MemberJoined" : "InvitationDeclined");
    return {
      command: "AnswerInvitation",
      input: { ...sharedThingOf(answered), accept: String(accept) },
    };
  },
  transitions: {
    AnAnswerNeverChangesTheOwner: ({ before, after }) =>
      [...after.accounts, ...after.buckets, ...after.goals].every((one, place) => {
        const was = [...before.accounts, ...before.buckets, ...before.goals][place];
        return (
          was !== undefined && "ownerId" in one && "ownerId" in was && one.ownerId === was.ownerId
        );
      }),
  },
}) {}
