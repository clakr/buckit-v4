import type { PastDistribution } from "../Account/distributions.ts";
import { reversalOf } from "../Account/earmarks.ts";
import type { ownDebt } from "../Debt/Debt.aggregate.ts";
import type { DebtId } from "../Debt/Debt.id.ts";
import { sumOf } from "../perCurrency.ts";

// Each of these is a function of its own, because the prover takes what they return over without
// looking inside. Together in the decision, they would give it too many cases.

type Past = Extract<typeof PastDistribution.Type, { readonly _tag: "Distribution" }>;

export const debtsPaidBy = ({ debts }: Past): ReadonlyArray<DebtId> =>
  debts.map(({ debtId }) => debtId);

/** Whether these are the debts that the distribution paid on, all of them and no others. */
export const isPaidOnExactly = (
  past: Past,
  debts: ReadonlyArray<{ readonly id: DebtId }>,
): boolean => {
  const paid = debtsPaidBy(past);
  return debts.length === paid.length && debts.every(({ id }) => paid.includes(id));
};

/** One part of what the distribution paid on a debt. */
export const paymentOn = <Part extends "amount" | "entryId">(
  { debts }: Past,
  debtId: DebtId,
  part: Part,
): Past["debts"][number][Part] => {
  const payment = debts.find((one) => one.debtId === debtId);
  if (payment === undefined) throw new Error(`The distribution paid nothing on ${debtId}`);
  return payment[part];
};

export const paidBy = ({ debts }: Past): number => sumOf(debts.map(({ amount }) => amount));

export const balanceWithoutPayments = (balance: number, past: Past): number =>
  balance + paidBy(past);

export const outstandingWithoutPayment = (
  { id, state }: { readonly id: DebtId; readonly state: Parameters<typeof ownDebt>[0] },
  past: Past,
): number => (state._tag === "Started" ? state.outstanding : 0) + paymentOn(past, id, "amount");

/** What reversing the distribution takes back from each bucket and goal, as far as it is held. */
export const takenBackFrom = (
  account: Parameters<typeof reversalOf>[0],
  { earmarks }: Past,
  by: Parameters<typeof reversalOf>[2],
) =>
  earmarks.map((changed) => {
    const { isOwn, parts, ...reversed } = reversalOf(account, changed, by);
    return { ...reversed, ...(isOwn ? {} : { parts }) };
  });

export const earmarkedAfterReversal = (
  earmarked: number,
  takenBack: ReturnType<typeof takenBackFrom>,
): number => earmarked + sumOf(takenBack.map(({ change }) => change));
