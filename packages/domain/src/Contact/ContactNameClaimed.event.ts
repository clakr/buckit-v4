import * as Domain from "@alchemy.run/domain";
import { ContactId } from "./Contact.id.ts";

export class ContactNameClaimed extends Domain.Event("ContactNameClaimed", {
  contactId: ContactId,
}) {}
