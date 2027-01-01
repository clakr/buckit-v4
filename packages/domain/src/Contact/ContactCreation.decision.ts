import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { isUuid } from "../Uuid.ts";
import { Contact } from "./Contact.aggregate.ts";
import { ContactNameClaim } from "./ContactNameClaim.aggregate.ts";
import { contactNameClaimId } from "./ContactNameClaim.id.ts";
import { ContactNameClaimed } from "./ContactNameClaimed.event.ts";
import { ContactNameTaken } from "./ContactNameTaken.rejection.ts";
import {
  ContactAlreadyExists,
  ContactCreated,
  CreateContact,
  InvalidContactId,
} from "./CreateContact.command.ts";

export class ContactCreation extends Domain.Decision(CreateContact, {
  reads: { contact: Contact, claim: ContactNameClaim },
  keyOf: (cmd) => ({
    contact: cmd.contactId,
    claim: contactNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ contact, claim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.contactId)) return yield* new InvalidContactId({ contactId: cmd.contactId });
    if (contact.state._tag !== "Uncreated") {
      return yield* new ContactAlreadyExists({ contactId: contact.id });
    }
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (claim.state._tag === "Claimed") {
      return yield* new ContactNameTaken({ contactId: claim.state.contactId });
    }
    return [
      contact.record(new ContactCreated({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId })),
      claim.record(new ContactNameClaimed({ contactId: contact.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId, name } = recorded(events, "ContactCreated");
    return { command: "CreateContact", input: { ownerId, name } };
  },
  transitions: {
    AContactIsCreatedOnce: ({ before }) => before.contact._tag === "Uncreated",
    AContactIsCreatedWithItsNameClaimed: ({ after, command }) =>
      after.claim._tag === "Claimed" && after.claim.contactId === command.contactId,
    AContactIsCreatedForTheUserWhoAsked: Effect.fn(function* ({ after }) {
      return after.contact._tag === "Created" && after.contact.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
