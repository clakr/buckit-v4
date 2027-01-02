import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserEmail } from "../UserEmail.middleware.ts";
import { InvitationDeclined } from "./InvitationDeclined.event.ts";
import { InvitationNotFound } from "./InvitationNotFound.rejection.ts";
import { AlreadyMember } from "./InviteMember.command.ts";
import { MemberJoined } from "./MemberJoined.event.ts";
import { NotOneThing } from "./NotOneThing.rejection.ts";
import { sharedThingFields } from "./sharedThing.ts";

export class AnswerInvitation extends Domain.Command(
  "AnswerInvitation",
  {
    middleware: [Session, UserEmail],
    input: {
      ...sharedThingFields,
      accept: Schema.Boolean.annotate({
        description:
          "True to become a member, false to decline. Ask the user: never decide it for them.",
      }),
    },
    events: [MemberJoined, InvitationDeclined],
    rejects: [NotOneThing, InvitationNotFound, AlreadyMember],
    reply: recordedReply,
  },
  {
    description:
      "Accept or decline an invitation that the user got. Accepting makes them a member of the account, bucket or goal at once. After declining, they can be invited again.",
  },
) {}
