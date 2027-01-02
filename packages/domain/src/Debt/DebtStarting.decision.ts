import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { entryId } from "../Account/Entry.id.ts";
import { otherSideOn } from "../Account/otherSide.ts";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { todayFor } from "../CalendarDate.ts";
import { CanUsePurpose } from "../CanUsePurpose.context.ts";
import { Contact, ownContact } from "../Contact/Contact.aggregate.ts";
import { decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal } from "../Entry.ts";
import { purposeOf } from "../Purpose.ts";
import { noteOf, recorded } from "../recorded.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { isUuid } from "../Uuid.ts";
import { Debt } from "./Debt.aggregate.ts";
import { DebtAlreadyExists, DebtStarted, InvalidDebtId, StartDebt } from "./StartDebt.command.ts";
import { accountInput, accountNamedBy, coveredFor, movedThrough } from "./throughAccount.ts";

export class DebtStarting extends Domain.Decision(StartDebt, {
  reads: { debt: Debt, contact: Contact, accounts: Account },
  keyOf: (cmd: StartDebt) => ({
    debt: cmd.debtId,
    contact: cmd.contactId,
    accounts: accountNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ debt, contact, accounts: [account] }, cmd, { now }) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const today = todayFor(yield* CurrentTimeZone, now);
    if (!isUuid(cmd.debtId)) return yield* new InvalidDebtId({ debtId: cmd.debtId });
    if (debt.state._tag !== "Unstarted") return yield* new DebtAlreadyExists({ debtId: debt.id });
    const own = ownContact(contact.state, contact.id, userId);
    if (own._tag !== "Created") return yield* own;
    const { amount, currency, direction } = cmd;
    if (!isCurrency(currency)) return yield* new UnknownCurrency({ currency });
    const refusal = amountRefusal(amount) ?? entryRefusal(cmd, today);
    if (refusal !== undefined) return yield* refusal;
    const unit = { currency, decimals: decimalsOf(currency) };
    const entry = entryOf(cmd, userId, agentId);
    const started = {
      debtId: debt.id,
      ownerId: userId,
      contactId: contact.id,
      direction,
      amount,
      ...unit,
      ...entry,
    };
    if (account === undefined || cmd.account === undefined) {
      return [debt.record(new DebtStarted(started))];
    }
    const leaves = direction === "owedToUser";
    const moved = movedThrough(account.state, cmd.account, cmd, {
      debt: unit,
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
        new DebtStarted({
          ...started,
          otherSide: otherSideOn(account, moved.does.amount),
          ...purposeOf(cmd.account),
        }),
      ),
      account.record(leaves ? new MoneyOutRecorded(money) : new MoneyInRecorded(money)),
    ];
  }),
  reply: (_, events) => {
    const started = recorded(events, "DebtStarted");
    const { debtId, contactId, direction, amount, currency, date } = started;
    return {
      command: "StartDebt",
      input: {
        debtId,
        contactId,
        direction,
        amount,
        currency,
        date,
        ...accountInput(started),
        ...noteOf(started),
      },
      ...coveredFor(started, events),
    };
  },
  transitions: {
    ADebtStartsOnce: ({ before }) => before.debt._tag === "Unstarted",
    ADebtStartsWithItsWholeAmountOutstanding: ({ after, command }) =>
      after.debt._tag === "Started" &&
      after.debt.outstanding === command.amount &&
      after.debt.outstanding > 0 &&
      after.debt.direction === command.direction,
    ADebtIsOfTheUserWhoAskedAndWithTheirContact: Effect.fn(function* ({ before, after }) {
      const userId = yield* CurrentUser;
      return (
        after.debt._tag === "Started" &&
        after.debt.ownerId === userId &&
        before.contact._tag === "Created" &&
        before.contact.ownerId === userId
      );
    }),
  },
}) {}
