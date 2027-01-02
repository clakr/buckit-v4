import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountIsClosed } from "../Account/AccountIsClosed.rejection.ts";
import { AccountNotFound } from "../Account/AccountNotFound.rejection.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { GoalNotFound } from "../Goal/GoalNotFound.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserEmail } from "../UserEmail.middleware.ts";
import { MemberInvited } from "./MemberInvited.event.ts";
import { NotOneThing } from "./NotOneThing.rejection.ts";
import { sharedThingFields } from "./sharedThing.ts";

/** Why a user can't share something, or change whom it is shared with. */
export const ownThingRejects = [
  NotOneThing,
  AccountNotFound,
  AccountIsClosed,
  BucketNotFound,
  BucketIsClosed,
  GoalNotFound,
  GoalIsAbandoned,
  NotOwner,
] as const;

export class InvalidEmail extends Domain.Rejection(
  "InvalidEmail",
  { email: Schema.String },
  { description: "This is not an email address." },
) {}

export class OwnEmail extends Domain.Rejection(
  "OwnEmail",
  {},
  { description: "This is the user's own email address. They need no invitation." },
) {}

export class AlreadyMember extends Domain.Rejection(
  "AlreadyMember",
  { email: Schema.String },
  { description: "The person with this email address is on it already." },
) {}

export class AlreadyInvited extends Domain.Rejection(
  "AlreadyInvited",
  { email: Schema.String },
  { description: "This email address has an invitation already, which isn't answered yet." },
) {}

export class InviteMember extends Domain.Command(
  "InviteMember",
  {
    middleware: [Session, UserEmail],
    input: {
      ...sharedThingFields,
      email: Schema.String.annotate({
        description:
          "The email address that the other person signs in to buckit with. Ask the user for it: never guess it.",
      }),
    },
    events: [MemberInvited],
    rejects: [...ownThingRejects, InvalidEmail, OwnEmail, AlreadyMember, AlreadyInvited],
    reply: recordedReply,
  },
  {
    description:
      "Share one of the user's own accounts, buckets or goals with another person. Once they accept, they are a member: they see everything that was ever recorded on it, and can record there too. Sharing an account shares none of the buckets and goals it holds money for, and the other way around: share each by itself. The invitation waits in buckit. No email is sent, so tell the user to let the person know, and that they can only sign in when they are on buckit's invite list.",
  },
) {}
