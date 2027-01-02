import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingAccount } from "./NamedAccount.ts";

export class AccountNotFound extends Domain.Rejection(
  "AccountNotFound",
  { account: Schema.String, similar: Schema.Array(MatchingAccount) },
  {
    description:
      "The user has no account with this name or ID. Accounts whose names contain it are listed.",
  },
) {}
