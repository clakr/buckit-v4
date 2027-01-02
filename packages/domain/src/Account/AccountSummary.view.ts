import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { Currency } from "../Currency.ts";
import { GoalId } from "../Goal/Goal.id.ts";
import { isSamePurpose, type Purpose, purposeOf } from "../Purpose.ts";
import { notShared, sharingFields, withNewOwner } from "../Sharing/members.ts";
import { sharingEvolves } from "../Sharing/sharingEvolves.ts";
import { UserId } from "../User.id.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountId } from "./Account.id.ts";
import { type EntryOutcome, HeldEarmark } from "./earmarks.ts";
import { openerOf, partsKept, withParts } from "./parts.ts";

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
  /** What was spent from each goal, for its progress. Missing in accounts stored before there were goals. */
  spent: Schema.optionalKey(Schema.Array(Schema.Struct({ goalId: GoalId, amount: Amount }))),
  closed: Schema.Boolean,
  ...sharingFields,
  ...partsKept,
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

interface Changed extends Purpose, Pick<Parameters<typeof withParts>[1], "change" | "parts"> {
  readonly heldAfter: number;
}

const withEarmark = (account: Summary | null, changed: Changed, userId: UserId) =>
  account && {
    ...account,
    others: withParts(account, { ...changed, purpose: purposeOf(changed), userId }),
    ...holding(account.balance, [
      ...account.earmarks.filter((earmark) => !isSamePurpose(earmark, changed)),
      ...(changed.heldAfter === 0 ? [] : [{ ...purposeOf(changed), amount: changed.heldAfter }]),
    ]),
  };

/** Counts what left the account from a goal as spent, and what a reversal gave back as not. */
const withSpending = (account: Summary | null, { earmark }: Pick<EntryOutcome, "earmark">) => {
  if (account === null || earmark?.goalId === undefined) return account;
  const { goalId, change } = earmark;
  const { spent = [] } = account;
  const before = spent.find((one) => one.goalId === goalId)?.amount ?? 0;
  return {
    ...account,
    spent: [...spent.filter((one) => one.goalId !== goalId), { goalId, amount: before - change }],
  };
};

const withMovement = (
  account: Summary | null,
  { balanceAfter, earmark, otherEarmark, userId }: EntryOutcome & { readonly userId: UserId },
) => {
  const moved = withBalance(account, balanceAfter);
  const changed = earmark === undefined ? moved : withEarmark(moved, earmark, userId);
  return otherEarmark === undefined ? changed : withEarmark(changed, otherEarmark, userId);
};

const withDistribution = (
  account: Summary | null,
  balanceAfter: number,
  earmarks: ReadonlyArray<Changed>,
  userId: UserId,
) =>
  earmarks.reduce(
    (changed, earmark) => withEarmark(changed, earmark, userId),
    withBalance(account, balanceAfter),
  );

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
      ...notShared,
      openerId: null,
      others: [],
    }),
    AccountRenamed: (account, e) => account && { ...account, name: e.name },
    AccountClosed: (account) => account && { ...account, closed: true },
    MoneyInRecorded: (account, e) => withBalance(account, e.balanceAfter),
    MoneyOutRecorded: (account, e) => withSpending(withMovement(account, e), e),
    TransferSent: (account, e) => withMovement(account, e),
    TransferReceived: (account, e) => withMovement(account, e),
    AccountReconciled: (account, e) => withBalance(account, e.balanceAfter),
    // Without another side, only the reversal of money out changes both the balance and an earmark.
    EntryReversed: (account, e) =>
      e.change === 0 || e.otherSide !== undefined
        ? withMovement(account, e)
        : withSpending(withMovement(account, e), e),
    MoneyEarmarked: (account, e) => withEarmark(account, { ...e, change: e.amount }, e.userId),
    EarmarkReleased: (account, e) => withEarmark(account, { ...e, change: 0 - e.amount }, e.userId),
    MoneyDistributed: (account, e) =>
      withDistribution(
        account,
        e.balanceAfter,
        e.earmarks.map((line) => ({ ...line, change: line.amount })),
        e.userId,
      ),
    DistributionReversed: (account, e) =>
      withDistribution(account, e.balanceAfter, e.earmarks, e.userId),
    EarmarkMoved: (account, e) =>
      withEarmark(
        withEarmark(account, { ...e.from, change: 0 - e.amount }, e.userId),
        { ...e.to, change: e.amount },
        e.userId,
      ),
    ...sharingEvolves,
    OwnershipHandedOver: (account, e) =>
      account && { ...withNewOwner(account, e), openerId: openerOf(account) },
  },
}) {}
