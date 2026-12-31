import * as Domain from "@alchemy.run/domain";
import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { Amount, isExact, whole } from "../Amount.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { CalendarDate, isAfter } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { BalanceTooLarge, MoneyInRecorded, RecordMoneyIn } from "./RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded, RecordMoneyOut } from "./RecordMoneyOut.command.ts";

const Open = Schema.TaggedStruct("Open", {
  ownerId: UserId,
  name: Schema.String,
  opened: CalendarDate,
  balance: Amount,
});

const AccountState = Schema.Union([Schema.TaggedStruct("Unopened", {}), Open]);

/** The user's own open account, or why no money can be recorded on it. */
const accountFor = (
  account: typeof AccountState.Type,
  cmd: RecordMoneyIn | RecordMoneyOut,
  userId: UserId,
  now: DateTime.Utc,
) => {
  if (account._tag !== "Open" || account.ownerId !== userId) {
    return new AccountNotFound({ account: cmd.accountId, similar: [] });
  }
  if (!isExact(cmd.amount)) return new InexactAmount({ amount: cmd.amount });
  if (cmd.amount <= 0) return new AmountNotPositive({ amount: cmd.amount });
  const refusal = entryRefusal(cmd, now);
  if (refusal !== undefined) return refusal;
  if (isAfter(account.opened, cmd.date)) {
    return new DateBeforeOpening({ date: cmd.date, opened: account.opened });
  }
  return account;
};

export class Account extends Domain.Aggregate("Account", {
  id: AccountId,
  state: AccountState,
  initial: { _tag: "Unopened" },
  commands: [RecordMoneyIn, RecordMoneyOut],
  events: [AccountOpened],
  keyOf: (cmd) => cmd.accountId,
  decide: {
    RecordMoneyIn: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = accountFor(state, cmd, userId, now);
      if (account._tag !== "Open") return yield* account;
      const balanceAfter = account.balance + whole(cmd.amount);
      if (!isExact(balanceAfter)) {
        return yield* new BalanceTooLarge({ balance: account.balance, amount: cmd.amount });
      }
      return [
        new MoneyInRecorded({
          amount: cmd.amount,
          balanceAfter,
          ...entryOf(cmd, userId, agentId),
        }),
      ];
    }),
    RecordMoneyOut: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = accountFor(state, cmd, userId, now);
      if (account._tag !== "Open") return yield* account;
      if (cmd.amount > account.balance) {
        return yield* new BalanceExceeded({ balance: account.balance, amount: cmd.amount });
      }
      return [
        new MoneyOutRecorded({
          amount: cmd.amount,
          balanceAfter: account.balance - whole(cmd.amount),
          ...entryOf(cmd, userId, agentId),
        }),
      ];
    }),
  },
  evolve: {
    AccountOpened: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      opened: e.date,
      balance: e.openingBalance,
    }),
    MoneyInRecorded: (s, e) => (s._tag === "Open" ? { ...s, balance: e.balanceAfter } : s),
    MoneyOutRecorded: (s, e) => (s._tag === "Open" ? { ...s, balance: e.balanceAfter } : s),
  },
  transitions: {
    MoneyInAddsItsAmount: ({ before, after, command }) =>
      command._tag !== "RecordMoneyIn" ||
      (before._tag === "Open" &&
        after._tag === "Open" &&
        after.balance > before.balance &&
        after.balance === before.balance + whole(command.amount)),
    MoneyOutTakesItsAmountAndNeverOverdraws: ({ before, after, command }) =>
      command._tag !== "RecordMoneyOut" ||
      (before._tag === "Open" &&
        after._tag === "Open" &&
        after.balance < before.balance &&
        after.balance === before.balance - whole(command.amount) &&
        after.balance >= 0),
    AnOpenAccountChangesOnlyForItsOwner: Effect.fn(function* ({ before }) {
      return before._tag !== "Open" || before.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
