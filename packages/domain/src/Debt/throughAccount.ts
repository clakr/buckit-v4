import {
  accountEntryRefusal,
  moneyInTo,
  moneyOutOf,
  ownAccount,
} from "../Account/Account.aggregate.ts";
import type { AccountId } from "../Account/Account.id.ts";
import { coveredFrom } from "../Account/covered.ts";
import type { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import type { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { amountRefusal } from "../amountRefusal.ts";
import type { Today } from "../CalendarDate.ts";
import type { EntryRequest } from "../Entry.ts";
import { countAlike, type Unit } from "../perCurrency.ts";
import { isNoPurpose, purposeOf } from "../Purpose.ts";
import type { UserId } from "../User.id.ts";
import { AccountAmountDiffers } from "./AccountAmountDiffers.rejection.ts";
import { AccountAmountMissing } from "./AccountAmountMissing.rejection.ts";
import type { ThroughAccount } from "./debtFields.ts";
import { NoMoneyOut } from "./NoMoneyOut.rejection.ts";
import type { DebtPaid } from "./PayDebt.command.ts";
import type { DebtStarted } from "./StartDebt.command.ts";

interface Asked extends EntryRequest {
  readonly amount: number;
  readonly account?: typeof ThroughAccount.Type;
}

/** What a decision reads for a debt's money: the account it names, and nothing otherwise. */
export const accountNamedBy = ({ account }: Pick<Asked, "account">): ReadonlyArray<AccountId> =>
  account === undefined ? [] : [account.accountId];

/** What money for a debt does to the account it goes through, or why it can't go through it. */
export const movedThrough = (
  state: Parameters<typeof ownAccount>[0],
  through: typeof ThroughAccount.Type,
  asked: Asked,
  {
    debt,
    leaves,
    userId,
    today,
  }: {
    readonly debt: Unit;
    /** Whether the money leaves the account, or arrives in it. */
    readonly leaves: boolean;
    readonly userId: UserId;
    readonly today: Today;
  },
) => {
  const account = ownAccount(state, through.accountId, userId);
  if (account._tag !== "Open") return account;
  const accountAmount = through.amount ?? asked.amount;
  const refusal = amountRefusal(accountAmount) ?? accountEntryRefusal(account.opened, asked, today);
  if (refusal !== undefined) return refusal;
  if (countAlike(debt, account)) {
    if (accountAmount !== asked.amount) {
      return new AccountAmountDiffers({ amount: asked.amount, accountAmount });
    }
  } else if (through.amount === undefined) {
    return new AccountAmountMissing({
      debtCurrency: debt.currency,
      accountCurrency: account.currency,
    });
  }
  const purpose = purposeOf(through);
  if (leaves) return moneyOutOf(account, accountAmount, purpose);
  return isNoPurpose(purpose) ? moneyInTo(account, accountAmount) : new NoMoneyOut();
};

/** Where the money a debt took out of an account came from, when it named a bucket or goal. */
export const coveredFor = (
  named: Parameters<typeof purposeOf>[0],
  events: ReadonlyArray<DebtStarted | DebtPaid | MoneyInRecorded | MoneyOutRecorded>,
) => {
  const out = events.find((event) => event._tag === "MoneyOutRecorded");
  return out === undefined || isNoPurpose(purposeOf(named)) ? {} : { covered: coveredFrom(out) };
};

/** What was recorded of an account, as part of a reply's input. */
export const accountInput = ({
  otherSide,
  ...named
}: {
  readonly otherSide?: { readonly accountId: AccountId; readonly amount: number };
} & Parameters<typeof purposeOf>[0]) =>
  otherSide === undefined
    ? {}
    : {
        accountId: otherSide.accountId,
        accountAmount: otherSide.amount,
        ...purposeOf(named),
      };
