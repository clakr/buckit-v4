import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingAccount } from "./NamedAccount.ts";

export class SeveralAccountsMatch extends Domain.Rejection(
  "SeveralAccountsMatch",
  { account: Schema.String, matches: Schema.Array(MatchingAccount) },
  {
    description:
      "Several of the user's accounts match. They are listed, each with its owner when that is someone else, to pick one by its ID.",
  },
) {}
