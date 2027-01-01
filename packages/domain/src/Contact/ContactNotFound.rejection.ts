import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NamedContact } from "./NamedContact.ts";

export class ContactNotFound extends Domain.Rejection(
  "ContactNotFound",
  { contact: Schema.String, similar: Schema.Array(NamedContact) },
  {
    description:
      "The user has no contact with this name or ID. Contacts whose names contain it are listed.",
  },
) {}
