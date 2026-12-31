import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { Currency } from "../Currency.ts";
import { UserId } from "../User.id.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountId } from "./Account.id.ts";
import { type EntryOutcome, HeldEarmark } from "./earmarks.ts";

export const AccountSummaryState = Schema.Struct({
  accountId: AccountId,
  ownerId: UserId,
  name: Schema.String,
  currency: Currency,
  decimals: Schema.Int,
  balance: Amount,
  overdrawn: Schema.Boolean,
  unallocated: Amount,
  overEarmarked: Schema.Boolean.annotate({
    description:
      "When true, unallocated funds are below zero and say by how much. New earmarks are refused until enough is released.",
  }),
  earmarks: Schema.Array(HeldEarmark),
  closed: Schema.Boolean,
});

type Summary = typeof AccountSummaryState.Type;

const holding = (balance: number, earmarks: Summary["earmarks"]) => {
  const unallocated = earmarks.reduce((left, { amount }) => left - amount, balance);
  return {
    balance,
    overdrawn: balance < 0,
    unallocated,
    overEarmarked: earmarks.length > 0 && unallocated < 0,
    earmarks,
  };
};

const withBalance = (account: Summary | null, balance: number) =>
  account && { ...account, ...holding(balance, account.earmarks) };

const withEarmark = (
  account: Summary | null,
  { bucketId, heldAfter }: { readonly bucketId: BucketId; readonly heldAfter: number },
) =>
  account && {
    ...account,
    ...holding(account.balance, [
      ...account.earmarks.filter((earmark) => earmark.bucketId !== bucketId),
      ...(heldAfter === 0 ? [] : [{ bucketId, amount: heldAfter }]),
    ]),
  };

const withMovement = (
  account: Summary | null,
  { balanceAfter, earmark, otherEarmark }: EntryOutcome,
) => {
  const moved = withBalance(account, balanceAfter);
  const changed = earmark === undefined ? moved : withEarmark(moved, earmark);
  return otherEarmark === undefined ? changed : withEarmark(changed, otherEarmark);
};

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
      ...holding(e.openingBalance, []),
      closed: false,
    }),
    AccountRenamed: (account, e) => account && { ...account, name: e.name },
    AccountClosed: (account) => account && { ...account, closed: true },
    MoneyInRecorded: (account, e) => withBalance(account, e.balanceAfter),
    MoneyOutRecorded: (account, e) => withMovement(account, e),
    TransferSent: (account, e) => withMovement(account, e),
    TransferReceived: (account, e) => withMovement(account, e),
    AccountReconciled: (account, e) => withBalance(account, e.balanceAfter),
    EntryReversed: (account, e) => withMovement(account, e),
    MoneyEarmarked: (account, e) => withEarmark(account, e),
    EarmarkReleased: (account, e) => withEarmark(account, e),
    EarmarkMoved: (account, e) => withEarmark(withEarmark(account, e.from), e.to),
  },
}) {}
