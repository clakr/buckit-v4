import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { entryId } from "../Account/Entry.id.ts";
import { otherSideOn } from "../Account/otherSide.ts";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { whole } from "../Amount.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { todayFor } from "../CalendarDate.ts";
import { CanUsePurpose } from "../CanUsePurpose.context.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf } from "../Entry.ts";
import { purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { Debt, unsettledDebt } from "./Debt.aggregate.ts";
import { DebtPaid, OutstandingExceeded, PayDebt } from "./PayDebt.command.ts";
import { accountInput, accountNamedBy, coveredFor, movedThrough } from "./throughAccount.ts";

export class DebtPaying extends Domain.Decision(PayDebt, {
  reads: { debt: Debt, accounts: Account },
  keyOf: (cmd: PayDebt) => ({ debt: cmd.debtId, accounts: accountNamedBy(cmd) }),
  decide: Effect.fn(function* ({ debt, accounts: [account] }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    const own = unsettledDebt(debt.state, cmd, userId, today);
    if (own._tag !== "Started") return yield* own;
    const { amount } = cmd;
    const refusal = amountRefusal(amount);
    if (refusal !== undefined) return yield* refusal;
    const { outstanding } = own;
    if (amount > outstanding) return yield* new OutstandingExceeded({ outstanding, amount });
    const entry = entryOf(cmd, userId, agentId);
    const paid = {
      debtId: debt.id,
      ownerId: own.ownerId,
      amount,
      outstandingAfter: outstanding - whole(amount),
      ...entry,
    };
    if (account === undefined || cmd.account === undefined) {
      return [debt.record(new DebtPaid(paid))];
    }
    const leaves = own.direction === "owedByUser";
    const moved = movedThrough(account.state, cmd.account, cmd, {
      debt: own,
      leaves,
      spender: { userId, canUsePurpose: yield* CanUsePurpose },
      today,
    });
    if (moved._tag !== "Moved") return yield* moved;
    const money = {
      ...moved.does,
      debt: { debtId: debt.id, entryId: entryId(debt.id, debt.version + 1), amount },
      ...entry,
    };
    return [
      debt.record(
        new DebtPaid({
          ...paid,
          otherSide: otherSideOn(account, moved.does.amount),
          ...purposeOf(cmd.account),
        }),
      ),
      account.record(leaves ? new MoneyOutRecorded(money) : new MoneyInRecorded(money)),
    ];
  }),
  reply: (_, events) => {
    const paid = recorded(events, "DebtPaid");
    const { debtId, amount, date } = paid;
    return {
      command: "PayDebt",
      input: { debtId, amount, date, ...accountInput(paid), ...noteOf(paid) },
      ...coveredFor(paid, events),
    };
  },
  transitions: {
    APaymentTakesItsAmountFromWhatIsOutstanding: ({ before, after, command }) =>
      before.debt._tag === "Started" &&
      after.debt._tag === "Started" &&
      after.debt.outstanding === before.debt.outstanding - whole(command.amount) &&
      after.debt.outstanding < before.debt.outstanding &&
      after.debt.outstanding >= 0,
  },
}) {}
