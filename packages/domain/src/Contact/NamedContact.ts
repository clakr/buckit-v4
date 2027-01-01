import * as Schema from "effect/Schema";
import { ContactId } from "./Contact.id.ts";

export const NamedContact = Schema.Struct({ contactId: ContactId, name: Schema.String });
