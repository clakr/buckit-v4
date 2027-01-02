import type { AccountId } from "../Account/Account.id.ts";
import { type Earmarks, heldWith } from "../Account/earmarks.ts";
import { entryId } from "../Account/Entry.id.ts";
import { isUsedIn, type UsedIn } from "../Account/usedAccounts.ts";
import type { Today } from "../CalendarDate.ts";
import { type ownDebt, unsettledDebt } from "../Debt/Debt.aggregate.ts";
import type { DebtId } from "../Debt/Debt.id.ts";
import { OutstandingExceeded } from "../Debt/PayDebt.command.ts";
import { ownPlan } from "../DistributionPlan/DistributionPlan.aggregate.ts";
import type { DistributionPlanId } from "../DistributionPlan/DistributionPlan.id.ts";
import { countAlike, sumOf, type Unit } from "../perCurrency.ts";
import { purposeOf } from "../Purpose.ts";
import type { UserId } from "../User.id.ts";
import type { DistributeMoney } from "./DistributeMoney.command.ts";
import {
  amountOfLine,
  type DistributedEarmark,
  type DistributedPayment,
  type Lines,
  linesText,
  percentOf,
} from "./lines.ts";
import { LinesExceedAmount } from "./LinesExceedAmount.rejection.ts";
import { payableDebt } from "./namedThings.ts";
import { NothingToDistribute } from "./NothingToDistribute.rejection.ts";
import { PlanCurrencyDiffers } from "./PlanCurrencyDiffers.rejection.ts";
import { PlanLinesDiffer } from "./PlanLinesDiffer.rejection.ts";

interface ReadDebt {
  readonly id: DebtId;
  readonly version: number;
  readonly state: Parameters<typeof ownDebt>[0];
}

type SetAside = ReadonlyArray<typeof DistributedEarmark.Type>;
type Payments = ReadonlyArray<typeof DistributedPayment.Type>;

/** Why a plan can't be used for this money, if it can't. */
export const planRefusal = (
  plan: {
    readonly id: DistributionPlanId;
    readonly state: Parameters<typeof ownPlan>[0];
  },
  lines: Lines,
  money: Unit,
  userId: UserId,
) => {
  const own = ownPlan(plan.state, plan.id, userId);
  if (own._tag !== "Open") return own;
  if (!countAlike(own, money)) {
    return new PlanCurrencyDiffers({
      planCurrency: own.currency,
      accountCurrency: money.currency,
    });
  }
  // Only the plan knows its lines, and this refusal is how the sender gets them.
  return linesText(own) === linesText(lines)
    ? undefined
    : new PlanLinesDiffer({ earmarks: own.earmarks, debts: own.debts });
};

/** What the lines set aside of the full amount. */
export const setAsideBy = (
  { earmarks, amount }: Pick<DistributeMoney, "earmarks" | "amount">,
  held: Earmarks,
): SetAside =>
  earmarks.map((line) => {
    const purpose = purposeOf(line);
    const taken = amountOfLine(line, amount);
    return {
      ...purpose,
      ...percentOf(line),
      amount: taken,
      heldAfter: heldWith(held, { ...purpose, change: taken }),
    };
  });

const outstandingOf = ({ state }: ReadDebt): number =>
  state._tag === "Started" ? state.outstanding : 0;

/** What the lines pay on debts. A plan never pays more than is outstanding. */
export const paymentsBy = (
  { debts: lines, amount, planId }: Pick<DistributeMoney, "debts" | "amount" | "planId">,
  debts: ReadonlyArray<ReadDebt>,
): Payments =>
  lines.map((line) => {
    const asked = amountOfLine(line, amount);
    const debt = debts.find(({ id }) => id === line.debtId);
    const most = planId === undefined || debt === undefined ? asked : outstandingOf(debt);
    const paid = Math.min(asked, most);
    return {
      debtId: line.debtId,
      ...percentOf(line),
      amount: paid,
      ...(paid === asked ? {} : { asked }),
      ...(paid === 0 || debt === undefined
        ? {}
        : { entryId: entryId(line.debtId, debt.version + 1) }),
    };
  });

/** Why these payments can't be made, if they can't. */
export const paymentsRefusal = (
  payments: Payments,
  debts: ReadonlyArray<ReadDebt>,
  cmd: Pick<DistributeMoney, "date" | "note" | "planId">,
  money: Unit,
  userId: UserId,
  today: Today,
) => {
  for (const debt of debts) {
    const payable = payableDebt(debt.state, debt.id, money, userId);
    if (payable._tag !== "Started") return payable;
    if (cmd.planId !== undefined && !isPaid(payments, debt.id)) continue;
    const unsettled = unsettledDebt(debt.state, { ...cmd, debtId: debt.id }, userId, today);
    if (unsettled._tag !== "Started") return unsettled;
    if (outstandingWithout(debt, payments) < 0) {
      return new OutstandingExceeded({
        outstanding: unsettled.outstanding,
        amount: paidOn(payments, debt.id),
      });
    }
  }
  return undefined;
};

export const paidOn = (payments: Payments, debtId: DebtId): number =>
  payments.find((payment) => payment.debtId === debtId)?.amount ?? 0;

export const isPaid = (payments: Payments, debtId: DebtId): boolean => paidOn(payments, debtId) > 0;

export const totalOf = (lines: ReadonlyArray<{ readonly amount: number }>): number =>
  sumOf(lines.map(({ amount }) => amount));

/** What all the lines take together. */
export const takenBy = (earmarks: SetAside, payments: Payments) =>
  totalOf(earmarks) + totalOf(payments);

/** Why the lines together can't come out of the full amount, if they can't. */
export const totalRefusal = (amount: number, earmarks: SetAside, payments: Payments) => {
  const total = takenBy(earmarks, payments);
  if (total === 0) return new NothingToDistribute();
  return total > amount ? new LinesExceedAmount({ amount, total }) : undefined;
};

export const outstandingWithout = (debt: ReadDebt, payments: Payments): number =>
  outstandingOf(debt) - paidOn(payments, debt.id);

/** Whether the lines set money aside for a bucket or goal that was never used in the account. */
export const isFirstUse = (
  purpose: {
    readonly id: string;
    readonly state: { readonly _tag: string; readonly accounts?: typeof UsedIn.Type };
  },
  earmarks: SetAside,
  accountId: AccountId,
): boolean =>
  !isUsedIn(purpose.state.accounts ?? [], accountId) &&
  earmarks.some(
    ({ bucketId, goalId, amount }) => (bucketId ?? goalId) === purpose.id && amount > 0,
  );
