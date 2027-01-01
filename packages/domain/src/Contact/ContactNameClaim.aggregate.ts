import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { ContactId } from "./Contact.id.ts";
import { ContactNameClaimId } from "./ContactNameClaim.id.ts";
import { ContactNameClaimed } from "./ContactNameClaimed.event.ts";
import { ContactNameFreed } from "./ContactNameFreed.event.ts";

export class ContactNameClaim extends Domain.Aggregate("ContactNameClaim", {
  id: ContactNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { contactId: ContactId }),
  ]),
  initial: { _tag: "Free" },
  events: [ContactNameClaimed, ContactNameFreed],
  evolve: {
    ContactNameClaimed: (_, e) => ({ _tag: "Claimed" as const, contactId: e.contactId }),
    ContactNameFreed: () => ({ _tag: "Free" as const }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherContact: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.contactId === before.contactId,
  },
}) {}
