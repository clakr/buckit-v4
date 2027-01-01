import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NamedContact } from "./NamedContact.ts";

export class SeveralContactsMatch extends Domain.Rejection(
  "SeveralContactsMatch",
  { contact: Schema.String, matches: Schema.Array(NamedContact) },
  { description: "Several of the user's contacts match. They are listed, to pick one by its ID." },
) {}
