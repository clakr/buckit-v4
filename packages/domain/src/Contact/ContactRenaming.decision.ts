import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { Contact, ownContact } from "./Contact.aggregate.ts";
import { ContactNameClaim } from "./ContactNameClaim.aggregate.ts";
import { contactNameClaimId } from "./ContactNameClaim.id.ts";
import { ContactNameClaimed } from "./ContactNameClaimed.event.ts";
import { ContactNameFreed } from "./ContactNameFreed.event.ts";
import { ContactNameTaken } from "./ContactNameTaken.rejection.ts";
import { ContactRenamed, RenameContact } from "./RenameContact.command.ts";

export class ContactRenaming extends Domain.Decision(RenameContact, {
  reads: { contact: Contact, currentClaim: ContactNameClaim, newClaim: ContactNameClaim },
  keyOf: (cmd) => ({
    contact: cmd.contactId,
    currentClaim: contactNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: contactNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ contact, currentClaim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownContact(contact.state, contact.id, userId);
    if (own._tag !== "Created") return yield* own;
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (currentClaim.state._tag !== "Claimed" || currentClaim.state.contactId !== contact.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const renamed = contact.record(
      new ContactRenamed({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId }),
    );
    if (newClaim.id === currentClaim.id) return [renamed];
    if (newClaim.state._tag === "Claimed") {
      return yield* new ContactNameTaken({ contactId: newClaim.state.contactId });
    }
    return [
      renamed,
      currentClaim.record(new ContactNameFreed({ contactId: contact.id })),
      newClaim.record(new ContactNameClaimed({ contactId: contact.id })),
    ];
  }),
  reply: (_, events) => {
    const { name } = recorded(events, "ContactRenamed");
    return { command: "RenameContact", input: { name } };
  },
  transitions: {
    ARenamedContactHasItsNameClaimed: ({ after, command }) =>
      after.contact._tag === "Created" &&
      after.contact.name === command.name &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.contactId === command.contactId,
  },
}) {}
