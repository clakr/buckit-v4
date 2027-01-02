import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Account } from "../Account/Account.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { isSameThing, type SharedThing, sharedThingFields, sharedThingOf } from "./sharedThing.ts";

const Things = Schema.Array(Schema.Struct(sharedThingFields));

const without = (things: typeof Things.Type, answered: SharedThing) =>
  things.filter((thing) => !isSameThing(thing, answered));

/** What each email address is invited to, in the order of the invitations. */
export class Invitations extends Domain.View("Invitations", {
  from: [Account, Bucket, Goal],
  key: Schema.String,
  keyOf: {
    MemberInvited: ({ event }) => event.email,
    InvitationCancelled: ({ event }) => event.email,
    InvitationDeclined: ({ event }) => event.email,
    MemberJoined: ({ event }) => event.email,
  },
  state: Things,
  initial: [],
  evolve: {
    MemberInvited: (things, event) => [...things, sharedThingOf(event)],
    InvitationCancelled: without,
    InvitationDeclined: without,
    MemberJoined: without,
  },
}) {}
