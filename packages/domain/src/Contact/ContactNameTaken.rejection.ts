import * as Domain from "@alchemy.run/domain";
import { ContactId } from "./Contact.id.ts";

export class ContactNameTaken extends Domain.Rejection(
  "ContactNameTaken",
  { contactId: ContactId },
  {
    description:
      "Another of the user's contacts has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}
