import * as Domain from "@alchemy.run/domain";
import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Schema from "effect/Schema";
import { Amount, isExact, whole } from "../Amount.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import type { BucketId } from "../Bucket/Bucket.id.ts";
import { CalendarDate, earliestDateAt, isAfter } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal, noteRefusal } from "../Entry.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";
import { EarmarkMoney, MoneyEarmarked } from "./EarmarkMoney.command.ts";
import { Earmarks, heldFor, withHeld } from "./earmarks.ts";
import { accountIdOf, type EntryId, entryId, placeOf } from "./Entry.id.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { PastEntries, pastEntry, withPastEntry, withReversal } from "./pastEntries.ts";
import { AccountReconciled, DatePassed, ReconcileAccount } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "./RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded, RecordMoneyOut } from "./RecordMoneyOut.command.ts";
import { EarmarkExceeded, EarmarkReleased, ReleaseEarmark } from "./ReleaseEarmark.command.ts";
import {
  EntryAlreadyReversed,
  EntryIsTransfer,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "./ReverseEntry.command.ts";
import { type TransferMoney, TransferReceived, TransferSent } from "./TransferMoney.command.ts";

const Open = Schema.TaggedStruct("Open", {
  ownerId: UserId,
  name: Schema.String,
  opened: CalendarDate,
  currency: Currency,
  decimals: Schema.Int,
  balance: Amount,
  /** What all its buckets hold together. */
  earmarked: Amount,
  earmarks: Earmarks,
  entries: PastEntries,
});

const AccountState = Schema.Union([Schema.TaggedStruct("Unopened", {}), Open]);

/** The user's own open account, or why they have none here. */
export const ownAccount = (account: typeof AccountState.Type, accountId: AccountId, userId: UserId) =>
  account._tag === "Open" && account.ownerId === userId
    ? account
    : new AccountNotFound({ account: accountId, similar: [] });

/** An entry of the user's own open account with that account, or why they have none here. */
export const ownEntry = (
  state: typeof AccountState.Type,
  accountId: AccountId,
  id: EntryId,
  userId: UserId,
) => {
  const account = ownAccount(state, accountId, userId);
  if (account._tag !== "Open") return new EntryNotFound({ entryId: id });
  const entry = pastEntry(account.entries, placeOf(id));
  return entry === undefined
    ? new EntryNotFound({ entryId: id })
    : { _tag: "Found" as const, account, entry };
};

type MovesMoney = RecordMoneyIn | RecordMoneyOut | EarmarkMoney | ReleaseEarmark;

/** Why an entry can't have the date and note it was asked for. */
export const accountEntryRefusal = (
  opened: string,
  cmd: MovesMoney | ReconcileAccount | TransferMoney,
  now: DateTime.Utc,
) => {
  const refusal = entryRefusal(cmd, now);
  if (refusal !== undefined) return refusal;
  return isAfter(opened, cmd.date)
    ? new DateBeforeOpening({ date: cmd.date, opened })
    : undefined;
};

/** Why money of this amount can't be recorded. */
export const amountRefusal = (amount: number) => {
  if (!isExact(amount)) return new InexactAmount({ amount });
  return amount <= 0 ? new AmountNotPositive({ amount }) : undefined;
};

/** The user's own open account, or why no money can be recorded on it. */
export const accountFor = (
  state: typeof AccountState.Type,
  cmd: MovesMoney,
  userId: UserId,
  now: DateTime.Utc,
) => {
  const account = ownAccount(state, cmd.accountId, userId);
  if (account._tag !== "Open") return account;
  return amountRefusal(cmd.amount) ?? accountEntryRefusal(account.opened, cmd, now) ?? account;
};

/** Whether a balance and what is earmarked in it can both be exact, with what is left unallocated. */
export const areExact = (balance: number, earmarked: number) =>
  isExact(balance) && isExact(earmarked) && isExact(balance - earmarked);

/** How much of an amount a bucket can cover with what it holds in the account. */
const coveredBy = (held: number, amount: number) => (held < amount ? held : amount);

/** The account once an entry was recorded on it. */
const withEntry = (
  account: typeof AccountState.Type,
  place: number,
  entry: Parameters<typeof withPastEntry>[2],
  balanceAfter: number,
) =>
  account._tag === "Open"
    ? {
        ...account,
        balance: balanceAfter,
        entries: withPastEntry(account.entries, String(place), entry),
      }
    : account;

/** The open account once an entry changed what a bucket holds in it. */
const withEarmark = (
  account: typeof Open.Type,
  { bucketId, heldAfter, earmarkedAfter }: {
    readonly bucketId: BucketId;
    readonly heldAfter: number;
    readonly earmarkedAfter: number;
  },
) => ({
  ...account,
  earmarked: earmarkedAfter,
  earmarks: withHeld(account.earmarks, bucketId, heldAfter),
});

/** The open account once an entry changed its balance and, for some, what a bucket holds in it. */
const withMovement = (
  account: typeof Open.Type,
  place: number,
  entry: { readonly change: number; readonly date: string; readonly otherEntryId?: EntryId },
  { balanceAfter, earmark }: Pick<MoneyOutRecorded | EntryReversed, "balanceAfter" | "earmark">,
) => {
  if (earmark === undefined) return withEntry(account, place, entry, balanceAfter);
  const { bucketId, change } = earmark;
  return withEntry(
    withEarmark(account, earmark),
    place,
    { ...entry, earmark: { bucketId, change } },
    balanceAfter,
  );
};

export class Account extends Domain.Aggregate("Account", {
  id: AccountId,
  state: AccountState,
  initial: { _tag: "Unopened" },
  commands: [RecordMoneyIn, RecordMoneyOut, ReconcileAccount, ReverseEntry, ReleaseEarmark],
  events: [AccountOpened, MoneyEarmarked, TransferSent, TransferReceived],
  keyOf: (cmd) =>
    cmd._tag === "ReverseEntry" ? accountIdOf(cmd.entryId) : cmd.accountId,
  decide: {
    RecordMoneyIn: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = accountFor(state, cmd, userId, now);
      if (account._tag !== "Open") return yield* account;
      const balanceAfter = account.balance + whole(cmd.amount);
      if (!areExact(balanceAfter, account.earmarked)) {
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
      const recorded = {
        amount: cmd.amount,
        balanceAfter: account.balance - whole(cmd.amount),
        ...entryOf(cmd, userId, agentId),
      };
      if (cmd.bucketId === undefined) return [new MoneyOutRecorded(recorded)];
      const { bucketId } = cmd;
      const held = heldFor(account.earmarks, bucketId);
      if (held === 0) return [new MoneyOutRecorded(recorded)];
      const taken = coveredBy(held, whole(cmd.amount));
      return [
        new MoneyOutRecorded({
          ...recorded,
          earmark: {
            bucketId,
            change: 0 - taken,
            heldAfter: held - taken,
            earmarkedAfter: account.earmarked - taken,
          },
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
      const unallocated = whole(cmd.balance) - account.earmarked;
      if (!isExact(unallocated)) return yield* new InexactAmount({ amount: unallocated });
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
      const found = ownEntry(state, id, cmd.entryId, userId);
      if (found._tag !== "Found") return yield* found;
      const { account, entry } = found;
      if (entry.otherEntryId !== undefined) {
        return yield* new EntryIsTransfer({ entryId: cmd.entryId, otherEntryId: entry.otherEntryId });
      }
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
      const reversal = {
        reverses: cmd.entryId,
        change,
        balanceAfter,
        ...entryOf({ ...cmd, date: entry.date }, userId, agentId),
      };
      if (entry.earmark === undefined) {
        if (!areExact(balanceAfter, account.earmarked)) {
          return yield* new BalanceTooLarge({ balance: account.balance, amount: change });
        }
        return [new EntryReversed(reversal)];
      }
      const { bucketId } = entry.earmark;
      const wanted = 0 - entry.earmark.change;
      const held = heldFor(account.earmarks, bucketId);
      const earmarkChange = held + wanted < 0 ? 0 - held : wanted;
      const earmarkedAfter = account.earmarked + earmarkChange;
      if (!areExact(balanceAfter, earmarkedAfter)) {
        return yield* new BalanceTooLarge({ balance: account.balance, amount: change });
      }
      return [
        new EntryReversed({
          ...reversal,
          earmark: {
            bucketId,
            change: earmarkChange,
            notTakenBack: earmarkChange - wanted,
            heldAfter: held + earmarkChange,
            earmarkedAfter,
          },
        }),
      ];
    }),
    ReleaseEarmark: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const account = accountFor(state, cmd, userId, now);
      if (account._tag !== "Open") return yield* account;
      const held = heldFor(account.earmarks, cmd.bucketId);
      if (cmd.amount > held) {
        return yield* new EarmarkExceeded({ bucketId: cmd.bucketId, held, amount: cmd.amount });
      }
      return [
        new EarmarkReleased({
          bucketId: cmd.bucketId,
          amount: cmd.amount,
          heldAfter: held - whole(cmd.amount),
          earmarkedAfter: account.earmarked - whole(cmd.amount),
          ...entryOf(cmd, userId, agentId),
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
      currency: e.currency,
      decimals: e.decimals,
      balance: e.openingBalance,
      earmarked: 0,
      earmarks: HashMap.empty(),
      entries: withPastEntry(HashMap.empty(), String(seq), {
        change: e.openingBalance,
        date: e.date,
      }),
    }),
    MoneyInRecorded: (s, e, { seq }) =>
      withEntry(s, seq, { change: e.amount, date: e.date }, e.balanceAfter),
    MoneyOutRecorded: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      return withMovement(s, seq, { change: 0 - whole(e.amount), date: e.date }, e);
    },
    TransferSent: (s, e, { seq }) =>
      withEntry(
        s,
        seq,
        { change: 0 - whole(e.amount), date: e.date, otherEntryId: e.otherSide.entryId },
        e.balanceAfter,
      ),
    TransferReceived: (s, e, { seq }) =>
      withEntry(
        s,
        seq,
        { change: e.amount, date: e.date, otherEntryId: e.otherSide.entryId },
        e.balanceAfter,
      ),
    AccountReconciled: (s, e, { seq }) =>
      withEntry(s, seq, { change: e.difference, date: e.date }, e.balanceAfter),
    EntryReversed: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const reversed = {
        ...s,
        entries: withReversal(s.entries, placeOf(e.reverses), String(seq)),
      };
      const entry = { change: e.change, date: e.date };
      return withMovement(
        reversed,
        seq,
        e.otherSide === undefined ? entry : { ...entry, otherEntryId: e.otherSide.entryId },
        e,
      );
    },
    MoneyEarmarked: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const earmark = { bucketId: e.bucketId, change: e.amount };
      return withEntry(withEarmark(s, e), seq, { change: 0, date: e.date, earmark }, s.balance);
    },
    EarmarkReleased: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const earmark = { bucketId: e.bucketId, change: 0 - whole(e.amount) };
      return withEntry(withEarmark(s, e), seq, { change: 0, date: e.date, earmark }, s.balance);
    },
  },
  reply: {
    RecordMoneyOut: (_, events) => {
      const [{ amount, earmark }] = events as readonly [MoneyOutRecorded];
      const change = earmark?.change ?? 0;
      return { fromBucket: 0 - change, fromUnallocated: amount + change };
    },
    ReverseEntry: (_, events) => {
      const [{ earmark }] = events as readonly [EntryReversed];
      return { notTakenBack: earmark?.notTakenBack ?? 0 };
    },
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
        entry.otherEntryId === undefined &&
        after.balance === before.balance - entry.change
      );
    },
    AReleaseTakesItsAmountFromEarmarksAlone: ({ before, after, command }) =>
      command._tag !== "ReleaseEarmark" ||
      (before._tag === "Open" &&
        after._tag === "Open" &&
        after.balance === before.balance &&
        after.earmarked === before.earmarked - whole(command.amount)),
    MoneyOutTakesFromEarmarksOnlyWhatItsBucketHolds: ({ before, after, command }) => {
      if (command._tag !== "RecordMoneyOut") return true;
      if (before._tag !== "Open" || after._tag !== "Open") return false;
      const held =
        command.bucketId === undefined ? 0 : heldFor(before.earmarks, command.bucketId);
      return after.earmarked === before.earmarked - coveredBy(held, whole(command.amount));
    },
    MoneyInAndReconciliationsLeaveEarmarks: ({ before, after, command }) =>
      (command._tag !== "RecordMoneyIn" &&
        command._tag !== "ReconcileAccount") ||
      (before._tag === "Open" &&
        after._tag === "Open" &&
        after.earmarked === before.earmarked),
    AnOpenAccountChangesOnlyForItsOwner: Effect.fn(function* ({ before }) {
      return before._tag !== "Open" || before.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
