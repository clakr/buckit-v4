import type { ownDebt } from "../Debt/Debt.aggregate.ts";
import type { DebtId } from "../Debt/Debt.id.ts";
import { DebtIsSettled } from "../Debt/DebtIsSettled.rejection.ts";
import { payableDebt, purposesRefusal } from "../Distribution/namedThings.ts";
import type { Unit } from "../perCurrency.ts";
import type { UserId } from "../User.id.ts";

/** What a decision read for the lines of a plan. */
interface Read {
  readonly buckets: Parameters<typeof purposesRefusal>[0];
  readonly goals: Parameters<typeof purposesRefusal>[1];
  readonly debts: ReadonlyArray<{
    readonly id: DebtId;
    readonly state: Parameters<typeof ownDebt>[0];
  }>;
}

/** Why a plan can't be saved with lines that name these. */
export const namedRefusal = ({ buckets, goals, debts }: Read, unit: Unit, userId: UserId) => {
  const refusal = purposesRefusal(buckets, goals, userId);
  if (refusal !== undefined) return refusal;
  for (const { id, state } of debts) {
    const debt = payableDebt(state, id, unit, userId);
    if (debt._tag !== "Started") return debt;
    if (debt.outstanding === 0) return new DebtIsSettled({ debtId: id });
  }
  return undefined;
};
