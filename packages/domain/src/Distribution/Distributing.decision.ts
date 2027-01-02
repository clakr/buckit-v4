import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account, accountFor, moneyInTo } from "../Account/Account.aggregate.ts";
import { UnallocatedFundsExceeded } from "../Account/EarmarkMoney.command.ts";
import { entryId } from "../Account/Entry.id.ts";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Debt } from "../Debt/Debt.aggregate.ts";
import { DebtPaid } from "../Debt/PayDebt.command.ts";
import { DistributionPlan } from "../DistributionPlan/DistributionPlan.aggregate.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { noteOf, recorded } from "../recorded.ts";
import { DistributeMoney, MoneyDistributed } from "./DistributeMoney.command.ts";
import {
  isFirstUse,
  isPaid,
  outstandingWithout,
  paidOn,
  paymentsBy,
  paymentsRefusal,
  planRefusal,
  setAsideBy,
  takenBy,
  totalOf,
  totalRefusal,
} from "./distributing.ts";
import { bucketsNamedBy, debtsNamedBy, goalsNamedBy, linesText, linesRefusal } from "./lines.ts";
import { purposesRefusal } from "./namedThings.ts";

export class Distributing extends Domain.Decision(DistributeMoney, {
  reads: { account: Account, plans: DistributionPlan, buckets: Bucket, goals: Goal, debts: Debt },
  keyOf: (cmd: DistributeMoney) => ({
    account: cmd.accountId,
    plans: cmd.planId === undefined ? [] : [cmd.planId],
    buckets: bucketsNamedBy(cmd),
    goals: goalsNamedBy(cmd),
    debts: debtsNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ account, plans: [plan], buckets, goals, debts }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const state = accountFor(account.state, cmd, userId, today);
    if (state._tag !== "Open") return yield* state;
    const { amount } = cmd;
    if (plan !== undefined) {
      const unfit = planRefusal(plan, cmd, state, userId);
      if (unfit !== undefined) return yield* unfit;
    }
    const linesWrong = linesRefusal(cmd);
    if (linesWrong !== undefined) return yield* linesWrong;
    const unusable = purposesRefusal(buckets, goals, userId);
    if (unusable !== undefined) return yield* unusable;
    const earmarks = setAsideBy(cmd, state.earmarks);
    const payments = paymentsBy(cmd, debts);
    const refusal =
      paymentsRefusal(payments, debts, cmd, state, userId, today) ??
      totalRefusal(amount, earmarks, payments);
    if (refusal !== undefined) return yield* refusal;

    let { balance } = state;
    if (cmd.recordMoneyIn) {
      const arrived = moneyInTo(state, amount);
      if (arrived._tag !== "Moved") return yield* arrived;
      balance = arrived.does.balanceAfter;
    }
    const balanceAfter = balance - totalOf(payments);
    const earmarkedAfter = state.earmarked + totalOf(earmarks);
    if (earmarkedAfter > balanceAfter) {
      return yield* new UnallocatedFundsExceeded({
        unallocated: balance - state.earmarked,
        amount: takenBy(earmarks, payments),
      });
    }

    const entry = entryOf(cmd, userId, agentId);
    const distributionId = entryId(account.id, account.version + (cmd.recordMoneyIn ? 2 : 1));
    return [
      ...(cmd.recordMoneyIn
        ? [account.record(new MoneyInRecorded({ amount, balanceAfter: balance, ...entry }))]
        : []),
      account.record(
        new MoneyDistributed({
          amount,
          ...(cmd.planId === undefined ? {} : { planId: cmd.planId }),
          earmarks,
          debts: payments,
          balanceAfter,
          earmarkedAfter,
          ...entry,
        }),
      ),
      ...debts
        .filter((debt) => isPaid(payments, debt.id))
        .map((debt) =>
          debt.record(
            new DebtPaid({
              debtId: debt.id,
              ownerId: userId,
              amount: paidOn(payments, debt.id),
              outstandingAfter: outstandingWithout(debt, payments),
              otherSide: {
                accountId: account.id,
                entryId: distributionId,
                amount: paidOn(payments, debt.id),
              },
              ...entry,
            }),
          ),
        ),
      ...buckets
        .filter((bucket) => isFirstUse(bucket, earmarks, account.id))
        .map((bucket) => bucket.record(new BucketUsedInAccount({ accountId: account.id }))),
      ...goals
        .filter((goal) => isFirstUse(goal, earmarks, account.id))
        .map((goal) => goal.record(new GoalUsedInAccount({ accountId: account.id }))),
    ];
  }),
  reply: (_, events) => {
    const distributed = recorded(events, "MoneyDistributed");
    const { amount, planId, earmarks, debts, date } = distributed;
    return {
      command: "DistributeMoney",
      input: {
        amount,
        recordMoneyIn: String(events.some(({ _tag }) => _tag === "MoneyInRecorded")),
        ...(planId === undefined ? { lines: linesText(distributed) } : { planId }),
        date,
        ...noteOf(distributed),
      },
      distributed: {
        earmarks,
        debts,
        remainder: amount - takenBy(earmarks, debts),
      },
    };
  },
}) {}
