import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { ContactId } from "./Contact.id.ts";
import { ContactNameClaimed } from "./ContactNameClaimed.event.ts";
import { ContactNameFreed } from "./ContactNameFreed.event.ts";
import { ContactNameTaken } from "./ContactNameTaken.rejection.ts";
import { ContactNotFound } from "./ContactNotFound.rejection.ts";

export class ContactRenamed extends Domain.Event("ContactRenamed", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class RenameContact extends Domain.Command(
  "RenameContact",
  {
    middleware: [Session],
    input: {
      contactId: ContactId,
      ownerId: UserId,
      currentName: Schema.String,
      name: Schema.String.annotate({ description: "The contact's new name." }),
    },
    events: [ContactRenamed, ContactNameFreed, ContactNameClaimed],
    rejects: [NotOwner, ContactNotFound, BlankName, NameTooLong, NameChanged, ContactNameTaken],
    reply: recordedReply,
  },
  {
    description: "Give a contact another name. Its old name can then be used for another contact.",
  },
) {}
