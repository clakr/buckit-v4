import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { amountRefusal } from "../amountRefusal.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { isAfter, todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { countAlike } from "../perCurrency.ts";
import { isNoPurpose, purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Account, accountEntryRefusal, areExact, usableAccount } from "./Account.aggregate.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { heldFor, outcomeOf } from "./earmarks.ts";
import { otherSideOn } from "./otherSide.ts";
import { canMove, isOwnEnough, movablePart, partsTaken } from "./parts.ts";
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
import { bucketNamedBy, goalNamedBy, usablePurpose } from "./usablePurpose.ts";
import { isUsedIn } from "./usedAccounts.ts";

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
    const sender = usableAccount(from.state, from.id, userId);
    if (sender._tag !== "Open") return yield* sender;
    const receiver = usableAccount(to.state, to.id, userId);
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
    const held = heldFor(sender.earmarks, purpose);
    let isNewThere = false;
    if (earmarked) {
      const shared = usablePurpose({ buckets, goals }, userId);
      if (shared._tag !== "Open" && shared._tag !== "Achieved") return yield* shared;
      isNewThere = !isUsedIn(shared.accounts, to.id);
      if (cmd.amount > held) {
        return yield* new EarmarkExceeded({ ...purpose, held, amount: cmd.amount });
      }
      if (!canMove(cmd.amount, sender, purpose, held, userId)) {
        const movable = movablePart(sender, purpose, held, userId);
        return yield* new EarmarkExceeded({ ...purpose, held: movable, amount: cmd.amount });
      }
    }
    const taken = earmarked
      ? {
          earmark: {
            ...outcomeOf(sender, { ...purpose, change: 0 - cmd.amount }),
            ...(isOwnEnough(sender, purpose, held, userId, cmd.amount)
              ? {}
              : { parts: partsTaken(sender, purpose, held, userId, cmd.amount) }),
          },
        }
      : {};
    const added = earmarked
      ? { earmark: outcomeOf(receiver, { ...purpose, change: amountArrived }) }
      : {};
    const receiverBalance = receiver.balance + amountArrived;
    if (!areExact(receiverBalance, added.earmark?.earmarkedAfter ?? receiver.earmarked)) {
      return yield* new BalanceTooLarge({ balance: receiver.balance, amount: amountArrived });
    }
    const entry = entryOf(cmd, userId, agentId);
    return [
      from.record(
        new TransferSent({
          amount: cmd.amount,
          balanceAfter: sender.balance - cmd.amount,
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
}) {}
