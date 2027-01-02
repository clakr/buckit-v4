import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { AccountId } from "./Account.id.ts";
import { EntryId, entryId } from "./Entry.id.ts";

/** The entry on an account that was recorded together with this one. */
export const OtherSide = Schema.Struct({
  accountId: AccountId,
  entryId: EntryId,
  amount: Amount.annotate({
    description:
      "That entry's own amount, in the smallest unit of its account's currency. Between currencies, the two amounts give the rate. When the other side is a distribution, it is only what that paid on this debt.",
  }),
});

/** The other side as the next entry of an account that a decision read. */
export const otherSideOn = (
  account: { readonly id: AccountId; readonly version: number },
  amount: number,
): typeof OtherSide.Type => ({
  accountId: account.id,
  entryId: entryId(account.id, account.version + 1),
  amount,
});
