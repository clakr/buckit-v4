import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { ContactId } from "./Contact.id.ts";
import { ContactNotFound } from "./ContactNotFound.rejection.ts";
import { ContactCreated } from "./CreateContact.command.ts";
import { ContactRenamed } from "./RenameContact.command.ts";

const ContactState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Created", { ownerId: UserId, name: Schema.String }),
]);

/** The user's own contact, or why they have none here. */
export const ownContact = (
  contact: typeof ContactState.Type,
  contactId: ContactId,
  userId: UserId,
) =>
  contact._tag === "Uncreated" || contact.ownerId !== userId
    ? new ContactNotFound({ contact: contactId, similar: [] })
    : contact;

export class Contact extends Domain.Aggregate("Contact", {
  id: ContactId,
  state: ContactState,
  initial: { _tag: "Uncreated" },
  events: [ContactCreated, ContactRenamed],
  evolve: {
    ContactCreated: (_, e) => ({ _tag: "Created" as const, ownerId: e.ownerId, name: e.name }),
    ContactRenamed: (s, e) => (s._tag === "Created" ? { ...s, name: e.name } : s),
  },
  transitions: {
    AContactKeepsItsOwner: ({ before, after }) =>
      before._tag !== "Created" || (after._tag === "Created" && after.ownerId === before.ownerId),
  },
}) {}
