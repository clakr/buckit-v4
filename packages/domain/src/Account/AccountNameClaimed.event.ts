import * as Domain from "@alchemy.run/domain";
import { AccountId } from "./Account.id.ts";

export class AccountNameClaimed extends Domain.Event("AccountNameClaimed", {
  accountId: AccountId,
}) {}
