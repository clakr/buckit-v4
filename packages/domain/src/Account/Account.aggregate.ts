import * as Domain from "@alchemy.run/domain";
import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Schema from "effect/Schema";
import { Amount, isExact, whole } from "../Amount.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { CalendarDate, earliestDateAt, isAfter } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal, noteRefusal } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";
import { accountIdOf, entryId, placeOf } from "./Entry.id.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { PastEntries, pastEntry, withPastEntry, withReversal } from "./pastEntries.ts";
import { AccountReconciled, DatePassed, ReconcileAccount } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "./RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded, RecordMoneyOut } from "./RecordMoneyOut.command.ts";
import {
  EntryAlreadyReversed,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "./ReverseEntry.command.ts";

const Open = Schema.TaggedStruct("Open", {
  ownerId: UserId,
  name: Schema.String,
  opened: CalendarDate,
  balance: Amount,
  entries: PastEntries,
});

const AccountState = Schema.Union([Schema.TaggedStruct("Unopened", {}), Open]);

/** The user's own open account, or why they have none here. */
const ownAccount = (account: typeof AccountState.Type, accountId: AccountId, userId: UserId) =>
  account._tag === "Open" && account.ownerId === userId
    ? account
    : new AccountNotFound({ account: accountId, similar: [] });

/** Why an entry can't have the date and note it was asked for. */
const accountEntryRefusal = (
  opened: string,
  cmd: RecordMoneyIn | RecordMoneyOut | ReconcileAccount,
  now: DateTime.Utc,
) => {
  const refusal = entryRefusal(cmd, now);
  if (refusal !== undefined) return refusal;
  return isAfter(opened, cmd.date)
    ? new DateBeforeOpening({ date: cmd.date, opened })
    : undefined;
};

/** The user's own open account, or why no money can be recorded on it. */
const accountFor = (
  state: typeof AccountState.Type,
  cmd: RecordMoneyIn | RecordMoneyOut,
  userId: UserId,
  now: DateTime.Utc,
) => {
  const account = ownAccount(state, cmd.accountId, userId);
  if (account._tag !== "Open") return account;
  if (!isExact(cmd.amount)) return new InexactAmount({ amount: cmd.amount });
  if (cmd.amount <= 0) return new AmountNotPositive({ amount: cmd.amount });
  return accountEntryRefusal(account.opened, cmd, now) ?? account;
};

/** The account once an entry changed its balance. */
const withEntry = (
  account: typeof AccountState.Type,
  place: number,
  change: number,
  { date, balanceAfter }: { readonly date: string; readonly balanceAfter: number },
) =>
  account._tag === "Open"
    ? {
        ...account,
        balance: balanceAfter,
        entries: withPastEntry(account.entries, String(place), change, date),
      }
    : account;

export class Account extends Domain.Aggregate("Account", {
  id: AccountId,
  state: AccountState,
  initial: { _tag: "Unopened" },
  commands: [RecordMoneyIn, RecordMoneyOut, ReconcileAccount, ReverseEntry],
  events: [AccountOpened],
  keyOf: (cmd) =>
    cmd._tag === "ReverseEntry" ? accountIdOf(cmd.entryId) : cmd.accountId,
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
    ReconcileAccount: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = ownAccount(state, cmd.accountId, userId);
      if (account._tag !== "Open") return yield* account;
      if (!isExact(cmd.balance)) return yield* new InexactAmount({ amount: cmd.balance });
      const refusal = accountEntryRefusal(account.opened, cmd, now);
      if (refusal !== undefined) return yield* refusal;
      const earliest = earliestDateAt(now);
      if (isAfter(earliest, cmd.date)) return yield* new DatePassed({ date: cmd.date, earliest });
      const difference = whole(cmd.balance) - account.balance;
      if (!isExact(difference)) return yield* new InexactAmount({ amount: difference });
      return [
        new AccountReconciled({
          difference,
          balanceAfter: cmd.balance,
          ...entryOf(cmd, userId, agentId),
        }),
      ];
    }),
    ReverseEntry: Effect.fn(function* (state, cmd, { id }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = ownAccount(state, id, userId);
      if (account._tag !== "Open") return yield* new EntryNotFound({ entryId: cmd.entryId });
      const entry = pastEntry(account.entries, placeOf(cmd.entryId));
      if (entry === undefined) return yield* new EntryNotFound({ entryId: cmd.entryId });
      if (entry.reversedBy !== undefined) {
        return yield* new EntryAlreadyReversed({
          entryId: cmd.entryId,
          reversedBy: entryId(id, entry.reversedBy),
        });
      }
      const refusal = noteRefusal(cmd);
      if (refusal !== undefined) return yield* refusal;
      const change = 0 - entry.change;
      const balanceAfter = account.balance + change;
      if (!isExact(balanceAfter)) {
        return yield* new BalanceTooLarge({ balance: account.balance, amount: change });
      }
      return [
        new EntryReversed({
          reverses: cmd.entryId,
          change,
          balanceAfter,
          ...entryOf({ ...cmd, date: entry.date }, userId, agentId),
        }),
      ];
    }),
  },
  evolve: {
    AccountOpened: (_, e, { seq }) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      opened: e.date,
      balance: e.openingBalance,
      entries: withPastEntry(HashMap.empty(), String(seq), e.openingBalance, e.date),
    }),
    MoneyInRecorded: (s, e, { seq }) => withEntry(s, seq, e.amount, e),
    MoneyOutRecorded: (s, e, { seq }) => withEntry(s, seq, 0 - whole(e.amount), e),
    AccountReconciled: (s, e, { seq }) => withEntry(s, seq, e.difference, e),
    EntryReversed: (s, e, { seq }) =>
      s._tag === "Open"
        ? withEntry(
            { ...s, entries: withReversal(s.entries, placeOf(e.reverses), String(seq)) },
            seq,
            e.change,
            e,
          )
        : s,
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
    AReconciliationLeavesTheRealBalance: ({ after, command }) =>
      command._tag !== "ReconcileAccount" ||
      (after._tag === "Open" && after.balance === command.balance),
    AReversalTakesBackAnEntryOnce: ({ before, after, command }) => {
      if (command._tag !== "ReverseEntry") return true;
      if (before._tag !== "Open" || after._tag !== "Open") return false;
      const entry = pastEntry(before.entries, placeOf(command.entryId));
      return (
        entry !== undefined &&
        entry.reversedBy === undefined &&
        after.balance === before.balance - entry.change
      );
    },
    AnOpenAccountChangesOnlyForItsOwner: Effect.fn(function* ({ before }) {
      return before._tag !== "Open" || before.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
