import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { Currency } from "../Currency.ts";
import { UserId } from "../User.id.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountId } from "./Account.id.ts";

export const AccountSummaryState = Schema.Struct({
  accountId: AccountId,
  ownerId: UserId,
  name: Schema.String,
  currency: Currency,
  decimals: Schema.Int,
  balance: Amount,
  overdrawn: Schema.Boolean,
});

const holding = (balance: number) => ({ balance, overdrawn: balance < 0 });

export class AccountSummary extends Domain.View("AccountSummary", {
  from: [Account],
  key: Account,
  state: Schema.NullOr(AccountSummaryState),
  initial: null,
  evolve: {
    AccountOpened: (_, e, { source }) => ({
      accountId: source.id,
      ownerId: e.ownerId,
      name: e.name,
      currency: e.currency,
      decimals: e.decimals,
      ...holding(e.openingBalance),
    }),
    MoneyInRecorded: (account, e) => account && { ...account, ...holding(e.balanceAfter) },
    MoneyOutRecorded: (account, e) => account && { ...account, ...holding(e.balanceAfter) },
    AccountReconciled: (account, e) => account && { ...account, ...holding(e.balanceAfter) },
    EntryReversed: (account, e) => account && { ...account, ...holding(e.balanceAfter) },
  },
}) {}
