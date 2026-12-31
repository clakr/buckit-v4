import * as Domain from "@alchemy.run/domain";
import { AccountId } from "./Account.id.ts";

export class AccountNameTaken extends Domain.Rejection(
  "AccountNameTaken",
  { accountId: AccountId },
  {
    description:
      "Another of the user's open accounts has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}
