import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { whole } from "../Amount.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { isAfter, todayFor } from "../CalendarDate.ts";
import type { Currency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { isNoPurpose, purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Account, accountEntryRefusal, areExact, ownAccount } from "./Account.aggregate.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { heldFor, outcomeOf } from "./earmarks.ts";
import { otherSideOn } from "./otherSide.ts";
import { bucketNamedBy, goalNamedBy, ownPurpose } from "./ownPurpose.ts";
import { BalanceExceeded } from "./RecordMoneyOut.command.ts";
import { EarmarkExceeded } from "./ReleaseEarmark.command.ts";
import {
  ArrivedAmountDiffers,
  ArrivedAmountMissing,
  SameAccount,
  TransferMoney,
  TransferReceived,
  TransferSent,
} from "./TransferMoney.command.ts";
import { isUsedIn } from "./usedAccounts.ts";

interface Unit {
  readonly currency: Currency;
  readonly decimals: number;
}

/** Whether an amount means the same in both accounts. A currency's decimals can change over time. */
const countAlike = (one: Unit, other: Unit) =>
  one.currency === other.currency && one.decimals === other.decimals;

export class Transferring extends Domain.Decision(TransferMoney, {
  reads: { from: Account, to: Account, buckets: Bucket, goals: Goal },
  keyOf: (cmd: TransferMoney) => ({
    from: cmd.fromAccountId,
    to: cmd.toAccountId,
    buckets: bucketNamedBy(cmd),
    goals: goalNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ from, to, buckets, goals }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    if (cmd.fromAccountId === cmd.toAccountId) return yield* new SameAccount();
    const sender = ownAccount(from.state, from.id, userId);
    if (sender._tag !== "Open") return yield* sender;
    const receiver = ownAccount(to.state, to.id, userId);
    if (receiver._tag !== "Open") return yield* receiver;
    const amountArrived = cmd.amountArrived ?? cmd.amount;
    const refusal = amountRefusal(cmd.amount) ?? amountRefusal(amountArrived);
    if (refusal !== undefined) return yield* refusal;
    if (countAlike(sender, receiver)) {
      if (amountArrived !== cmd.amount) {
        return yield* new ArrivedAmountDiffers({ amount: cmd.amount, amountArrived });
      }
    } else if (cmd.amountArrived === undefined) {
      return yield* new ArrivedAmountMissing({
        fromCurrency: sender.currency,
        toCurrency: receiver.currency,
      });
    }
    const bothOpened = isAfter(receiver.opened, sender.opened) ? receiver.opened : sender.opened;
    const entryRefusal = accountEntryRefusal(bothOpened, cmd, today);
    if (entryRefusal !== undefined) return yield* entryRefusal;
    if (cmd.amount > sender.balance) {
      return yield* new BalanceExceeded({ balance: sender.balance, amount: cmd.amount });
    }
    const purpose = purposeOf(cmd);
    const earmarked = !isNoPurpose(purpose);
    let isNewThere = false;
    if (earmarked) {
      const owned = ownPurpose({ buckets, goals }, userId);
      if (owned._tag !== "Open" && owned._tag !== "Achieved") return yield* owned;
      isNewThere = !isUsedIn(owned.accounts, to.id);
      const held = heldFor(sender.earmarks, purpose);
      if (cmd.amount > held) {
        return yield* new EarmarkExceeded({ ...purpose, held, amount: cmd.amount });
      }
    }
    const taken = earmarked
      ? { earmark: outcomeOf(sender, { ...purpose, change: 0 - whole(cmd.amount) }) }
      : {};
    const added = earmarked
      ? { earmark: outcomeOf(receiver, { ...purpose, change: whole(amountArrived) }) }
      : {};
    const receiverBalance = receiver.balance + whole(amountArrived);
    if (!areExact(receiverBalance, added.earmark?.earmarkedAfter ?? receiver.earmarked)) {
      return yield* new BalanceTooLarge({ balance: receiver.balance, amount: amountArrived });
    }
    const entry = entryOf(cmd, userId, agentId);
    return [
      from.record(
        new TransferSent({
          amount: cmd.amount,
          balanceAfter: sender.balance - whole(cmd.amount),
          otherSide: otherSideOn(to, amountArrived),
          ...taken,
          ...entry,
        }),
      ),
      to.record(
        new TransferReceived({
          amount: amountArrived,
          balanceAfter: receiverBalance,
          otherSide: otherSideOn(from, cmd.amount),
          ...added,
          ...entry,
        }),
      ),
      ...(isNewThere
        ? [
            ...buckets.map((one) => one.record(new BucketUsedInAccount({ accountId: to.id }))),
            ...goals.map((one) => one.record(new GoalUsedInAccount({ accountId: to.id }))),
          ]
        : []),
    ];
  }),
  reply: (_, events) => {
    const sent = recorded(events, "TransferSent");
    const received = recorded(events, "TransferReceived");
    return {
      command: "TransferMoney",
      input: {
        fromAccountId: received.otherSide.accountId,
        toAccountId: sent.otherSide.accountId,
        amount: sent.amount,
        amountArrived: received.amount,
        ...(sent.earmark === undefined ? {} : purposeOf(sent.earmark)),
        date: sent.date,
        ...noteOf(sent),
      },
    };
  },
  transitions: {
    ATransferTakesFromOneAccountWhatItNamesAndNeverOverdraws: ({ before, after, command }) =>
      before.from._tag === "Open" &&
      after.from._tag === "Open" &&
      after.from.balance === before.from.balance - whole(command.amount) &&
      after.from.balance < before.from.balance &&
      after.from.balance >= 0,
    ATransferAddsToTheOtherAccountWhatArrived: ({ before, after, command }) =>
      before.to._tag === "Open" &&
      after.to._tag === "Open" &&
      after.to.balance > before.to.balance &&
      after.to.balance === before.to.balance + whole(command.amountArrived ?? command.amount),
    WithinOneCurrencyATransferCreatesNoMoney: ({ before, after }) =>
      before.from._tag === "Open" &&
      before.to._tag === "Open" &&
      after.from._tag === "Open" &&
      after.to._tag === "Open" &&
      (!countAlike(before.from, before.to) ||
        after.from.balance + after.to.balance === before.from.balance + before.to.balance),
    ATransferMovesEarmarksOnlyForThePurposeItNames: ({ before, after, command }) => {
      if (before.from._tag !== "Open" || before.to._tag !== "Open") return false;
      if (after.from._tag !== "Open" || after.to._tag !== "Open") return false;
      const named = !isNoPurpose(purposeOf(command));
      const left = named ? whole(command.amount) : 0;
      const arrived = named ? whole(command.amountArrived ?? command.amount) : 0;
      return (
        after.from.earmarked === before.from.earmarked - left &&
        after.to.earmarked === before.to.earmarked + arrived
      );
    },
    ATransferNeverTakesMoreThanItsPurposeHolds: ({ before, command }) =>
      isNoPurpose(purposeOf(command)) ||
      (before.from._tag === "Open" &&
        whole(command.amount) <= heldFor(before.from.earmarks, purposeOf(command))),
  },
}) {}
