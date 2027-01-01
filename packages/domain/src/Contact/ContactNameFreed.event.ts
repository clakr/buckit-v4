import * as Domain from "@alchemy.run/domain";
import { ContactId } from "./Contact.id.ts";

export class ContactNameFreed extends Domain.Event("ContactNameFreed", {
  contactId: ContactId,
}) {}
