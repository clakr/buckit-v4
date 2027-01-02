import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { NewOwnerHasName } from "../Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../Sharing/OwnershipHandedOver.event.ts";
import { UserId } from "../User.id.ts";
import { UserEmail } from "../UserEmail.middleware.ts";
import { AccountId } from "./Account.id.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { AccountNameClaimed } from "./AccountNameClaimed.event.ts";
import { AccountNameFreed } from "./AccountNameFreed.event.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";

export class HandOverAccount extends Domain.Command(
  "HandOverAccount",
  {
    middleware: [Session, UserEmail],
    input: {
      accountId: AccountId,
      ownerId: UserId,
      currentName: Schema.String,
      newOwnerId: UserId.annotate({
        description: "The user ID of the member who becomes its owner.",
      }),
    },
    events: [OwnershipHandedOver, AccountNameFreed, AccountNameClaimed],
    rejects: [NotOwner, AccountNotFound, AccountIsClosed, NotMember, NameChanged, NewOwnerHasName],
    reply: recordedReply,
  },
  {
    description:
      "Make a member the owner of one of the user's own, shared accounts. It happens at once, and the user stays a member, who can then leave. Only the new owner can hand it back.",
  },
) {}
