import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { InvitationCancelled } from "./InvitationCancelled.event.ts";
import { InvitationNotFound } from "./InvitationNotFound.rejection.ts";
import { ownThingRejects } from "./InviteMember.command.ts";
import { sharedThingFields } from "./sharedThing.ts";

export class CancelInvitation extends Domain.Command(
  "CancelInvitation",
  {
    middleware: [Session],
    input: { ...sharedThingFields, email: Schema.String },
    events: [InvitationCancelled],
    rejects: [...ownThingRejects, InvitationNotFound],
    reply: recordedReply,
  },
  {
    description:
      "Take back an invitation to one of the user's own accounts, buckets or goals that isn't answered yet.",
  },
) {}
