import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NamedAccount } from "./NamedAccount.ts";

export class SeveralAccountsMatch extends Domain.Rejection(
  "SeveralAccountsMatch",
  { account: Schema.String, matches: Schema.Array(NamedAccount) },
  { description: "Several of the user's accounts match. They are listed, to pick one by its ID." },
) {}
