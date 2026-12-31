import * as Domain from "@alchemy.run/domain";
import { AccountId } from "./Account.id.ts";

export class AccountIsClosed extends Domain.Rejection(
  "AccountIsClosed",
  { accountId: AccountId },
  {
    description:
      "The account is closed, which is final. Nothing can be recorded on it, and its entries can't be reversed.",
  },
) {}
