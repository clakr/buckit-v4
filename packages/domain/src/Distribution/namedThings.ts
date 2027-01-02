import { ownBucket } from "../Bucket/Bucket.aggregate.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { ownDebt } from "../Debt/Debt.aggregate.ts";
import type { DebtId } from "../Debt/Debt.id.ts";
import { ownOpenGoal } from "../Goal/Goal.aggregate.ts";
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
  buckets: ReadonlyArray<Read<BucketId, Parameters<typeof ownBucket>[0]>>,
  goals: ReadonlyArray<Read<GoalId, Parameters<typeof ownOpenGoal>[0]>>,
  userId: UserId,
) => {
  for (const { id, state } of buckets) {
    const own = ownBucket(state, id, userId);
    if (own._tag !== "Open") return own;
  }
  for (const { id, state } of goals) {
    const own = ownOpenGoal(state, id, userId);
    if (own._tag !== "Open") return own;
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
