import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { byName } from "../Name.ts";
import { UserId } from "../User.id.ts";
import { Contact } from "./Contact.aggregate.ts";
import { ContactId } from "./Contact.id.ts";

export const OwnedContact = Schema.Struct({
  contactId: ContactId,
  ownerId: UserId,
  name: Schema.String,
});

export class OwnedContacts extends Domain.View("OwnedContacts", {
  from: [Contact],
  key: UserId,
  keyOf: {
    ContactCreated: ({ event }) => event.ownerId,
    ContactRenamed: ({ event }) => event.ownerId,
  },
  state: Schema.Record(ContactId, OwnedContact),
  initial: {},
  evolve: {
    ContactCreated: (contacts, e, { source }) => ({
      ...contacts,
      [source.id]: { contactId: source.id, ownerId: e.ownerId, name: e.name },
    }),
    ContactRenamed: (contacts, e, { source }) => {
      const contact = contacts[source.id];
      return contact === undefined
        ? contacts
        : { ...contacts, [source.id]: { ...contact, name: e.name } };
    },
  },
}) {}

export const sortedContacts = (
  owned: Option.Option<Readonly<Record<string, typeof OwnedContact.Type>>>,
) => Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
