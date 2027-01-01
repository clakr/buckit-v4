import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { ContactId } from "./Contact.id.ts";
import { ContactNameClaimed } from "./ContactNameClaimed.event.ts";
import { ContactNameTaken } from "./ContactNameTaken.rejection.ts";

export class ContactCreated extends Domain.Event("ContactCreated", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class InvalidContactId extends Domain.Rejection(
  "InvalidContactId",
  { contactId: ContactId },
  { description: "A contact ID must be a UUID, in lowercase." },
) {}

export class ContactAlreadyExists extends Domain.Rejection(
  "ContactAlreadyExists",
  { contactId: ContactId },
  { description: "A contact with this ID already exists." },
) {}

export class CreateContact extends Domain.Command(
  "CreateContact",
  {
    middleware: [Session],
    input: {
      contactId: ContactId.annotate({
        description: "A new lowercase UUID for the contact. Send the same one again when retrying.",
      }),
      ownerId: UserId.annotate({ description: "The ID of the user creating the contact." }),
      name: Schema.String,
    },
    events: [ContactCreated, ContactNameClaimed],
    rejects: [
      NotOwner,
      InvalidContactId,
      ContactAlreadyExists,
      BlankName,
      NameTooLong,
      ContactNameTaken,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Create a contact: someone the user owes or is owed by, known only by name. Needed once, before the first debt with them.",
  },
) {}
