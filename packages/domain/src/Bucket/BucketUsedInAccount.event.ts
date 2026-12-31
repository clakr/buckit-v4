import * as Domain from "@alchemy.run/domain";
import { AccountId } from "../Account/Account.id.ts";

/** Money was set aside for the bucket in this account for the first time. */
export class BucketUsedInAccount extends Domain.Event("BucketUsedInAccount", {
  accountId: AccountId,
}) {}
