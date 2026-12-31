import * as Domain from "@alchemy.run/domain";
import { AccountId } from "./Account.id.ts";

export class AccountNameFreed extends Domain.Event("AccountNameFreed", {
  accountId: AccountId,
}) {}
