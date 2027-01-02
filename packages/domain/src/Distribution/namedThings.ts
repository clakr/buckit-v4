import { usableBucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { ownDebt } from "../Debt/Debt.aggregate.ts";
import type { DebtId } from "../Debt/Debt.id.ts";
import { usableOpenGoal } from "../Goal/Goal.aggregate.ts";
import type { GoalId } from "../Goal/Goal.id.ts";
import { countAlike, type Unit } from "../perCurrency.ts";
import type { UserId } from "../User.id.ts";
import { DebtCurrencyDiffers } from "./DebtCurrencyDiffers.rejection.ts";
import { DebtIsOwedToUser } from "./DebtIsOwedToUser.rejection.ts";

interface Read<Id, State> {
  readonly id: Id;
  readonly state: State;
}

/** Why money can't be set aside for one of these buckets and goals, if it can't. */
export const purposesRefusal = (
  buckets: ReadonlyArray<Read<BucketId, Parameters<typeof usableBucket>[0]>>,
  goals: ReadonlyArray<Read<GoalId, Parameters<typeof usableOpenGoal>[0]>>,
  userId: UserId,
) => {
  for (const { id, state } of buckets) {
    const usable = usableBucket(state, id, userId);
    if (usable._tag !== "Open") return usable;
  }
  for (const { id, state } of goals) {
    const usable = usableOpenGoal(state, id, userId);
    if (usable._tag !== "Open") return usable;
  }
  return undefined;
};

/** A debt that the user can pay with money in this unit, settled or not, or why they can't. */
export const payableDebt = (
  state: Parameters<typeof ownDebt>[0],
  debtId: DebtId,
  money: Unit,
  userId: UserId,
) => {
  const debt = ownDebt(state, debtId, userId);
  if (debt._tag !== "Started") return debt;
  if (debt.direction !== "owedByUser") return new DebtIsOwedToUser({ debtId });
  return countAlike(debt, money)
    ? debt
    : new DebtCurrencyDiffers({ debtId, debtCurrency: debt.currency, currency: money.currency });
};
