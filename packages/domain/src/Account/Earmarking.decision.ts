import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { whole } from "../Amount.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { isOn } from "../Sharing/members.ts";
import { Account, accountFor } from "./Account.aggregate.ts";
import { EarmarkMoney, MoneyEarmarked, UnallocatedFundsExceeded } from "./EarmarkMoney.command.ts";
import { heldWith } from "./earmarks.ts";
import { bucketNamedBy, goalNamedBy, usableOpenPurpose } from "./usablePurpose.ts";
import { isUsedIn } from "./usedAccounts.ts";

export class Earmarking extends Domain.Decision(EarmarkMoney, {
  reads: { account: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: EarmarkMoney) => ({
    account: cmd.accountId,
    buckets: bucketNamedBy(cmd),
    goals: goalNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ account, buckets, goals }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const state = accountFor(account.state, cmd, userId, today);
    if (state._tag !== "Open") return yield* state;
    const purpose = purposeOf(cmd);
    const shared = usableOpenPurpose({ buckets, goals }, userId);
    if (shared._tag !== "Open") return yield* shared;
    const unallocated = state.balance - state.earmarked;
    if (cmd.amount > unallocated) {
      return yield* new UnallocatedFundsExceeded({ unallocated, amount: cmd.amount });
    }
    return [
      account.record(
        new MoneyEarmarked({
          ...purpose,
          amount: cmd.amount,
          heldAfter: heldWith(state.earmarks, { ...purpose, change: whole(cmd.amount) }),
          earmarkedAfter: state.earmarked + whole(cmd.amount),
          ...entryOf(cmd, userId, agentId),
        }),
      ),
      ...(isUsedIn(shared.accounts, account.id)
        ? []
        : [
            ...buckets.map((one) => one.record(new BucketUsedInAccount({ accountId: account.id }))),
            ...goals.map((one) => one.record(new GoalUsedInAccount({ accountId: account.id }))),
          ]),
    ];
  }),
  reply: (_, events) => {
    const earmarked = recorded(events, "MoneyEarmarked");
    const { amount, date } = earmarked;
    return {
      command: "EarmarkMoney",
      input: { ...purposeOf(earmarked), amount, date, ...noteOf(earmarked) },
    };
  },
  transitions: {
    AnEarmarkNeverExceedsUnallocatedFunds: ({ before, after, command }) =>
      before.account._tag === "Open" &&
      after.account._tag === "Open" &&
      after.account.balance === before.account.balance &&
      after.account.earmarked === before.account.earmarked + whole(command.amount) &&
      after.account.earmarked <= after.account.balance,
    AnEarmarkIsForAnOpenBucketOrGoalThatTheUserIsOn: Effect.fn(function* ({ before }) {
      const userId = yield* CurrentUser;
      const purposes = [...before.buckets, ...before.goals];
      return (
        purposes.length === 1 && purposes.every((one) => one._tag === "Open" && isOn(one, userId))
      );
    }),
  },
}) {}
