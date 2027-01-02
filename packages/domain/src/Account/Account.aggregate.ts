import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Schema from "effect/Schema";
import { Amount, isExact, whole } from "../Amount.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { BucketClosedInAccount } from "../Bucket/BucketClosedInAccount.event.ts";
import { CalendarDate, isAfter, type Today, todayFor } from "../CalendarDate.ts";
import { Currency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { DatePassed } from "../DatePassed.rejection.ts";
import { type DistributeMoney, MoneyDistributed } from "../Distribution/DistributeMoney.command.ts";
import { DistributionReversed } from "../Distribution/ReverseDistribution.command.ts";
import { entryOf, entryRefusal, type EntryRequest, noteRefusal } from "../Entry.ts";
import { GoalAbandonedInAccount } from "../Goal/GoalAbandonedInAccount.event.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { isNoPurpose, isTwoPurposes, type Purpose, purposeOf } from "../Purpose.ts";
import { recorded } from "../recorded.ts";
import { UserId } from "../User.id.ts";
import { AccountId } from "./Account.id.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { AccountClosed } from "./CloseAccount.command.ts";
import { coveredFrom } from "./covered.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";
import type { DebtSide } from "./debtSide.ts";
import {
  PastDistributions,
  pastDistribution,
  pastDistributionOf,
  withAllHeld,
  withDistribution,
  withDistributionReversed,
} from "./distributions.ts";
import { EarmarkMoney, MoneyEarmarked } from "./EarmarkMoney.command.ts";
import { EarmarkReleased } from "./EarmarkReleased.event.ts";
import {
  ClosedPurposes,
  type EarmarkChange,
  Earmarks,
  changeIn,
  closedRefusal,
  type EntryOutcome,
  heldFor,
  outcomeOf,
  reversalOf,
  withClosed,
  withHeld,
} from "./earmarks.ts";
import { accountIdOf, type EntryId, entryId, placeOf } from "./Entry.id.ts";
import { EntryIsDistribution } from "./EntryIsDistribution.rejection.ts";
import { EarmarkMoved, type MoveEarmark } from "./MoveEarmark.command.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import {
  PastEntries,
  type PastEntry,
  pastEntry,
  withPastEntry,
  withReversal,
} from "./pastEntries.ts";
import { AccountReconciled, ReconcileAccount } from "./ReconcileAccount.command.ts";
import { MoneyInRecorded, RecordMoneyIn } from "./RecordMoneyIn.command.ts";
import { BalanceExceeded, MoneyOutRecorded, RecordMoneyOut } from "./RecordMoneyOut.command.ts";
import { EarmarkExceeded, ReleaseEarmark } from "./ReleaseEarmark.command.ts";
import { AccountRenamed } from "./RenameAccount.command.ts";
import {
  EntryAlreadyReversed,
  EntryIsForDebt,
  EntryIsTransfer,
  EntryNotFound,
  EntryReversed,
  ReverseEntry,
} from "./ReverseEntry.command.ts";
import { TransferReceived, TransferSent } from "./TransferMoney.command.ts";

const Open = Schema.TaggedStruct("Open", {
  ownerId: UserId,
  name: Schema.String,
  opened: CalendarDate,
  currency: Currency,
  decimals: Schema.Int,
  balance: Amount,
  /** What all its buckets and goals hold together. */
  earmarked: Amount,
  earmarks: Earmarks,
  /** Abandoned goals too. Stored accounts have it under this name. */
  closedBuckets: ClosedPurposes,
  entries: PastEntries,
  /** Missing in accounts stored before there were distributions. */
  distributions: Schema.optionalKey(PastDistributions),
});

const AccountState = Schema.Union([
  Schema.TaggedStruct("Unopened", {}),
  Open,
  Schema.TaggedStruct("Closed", { ownerId: UserId }),
]);

/** The user's own open account, or why they have none here. */
export const ownAccount = (
  account: typeof AccountState.Type,
  accountId: AccountId,
  userId: UserId,
) => {
  if (account._tag === "Unopened" || account.ownerId !== userId) {
    return new AccountNotFound({ account: accountId, similar: [] });
  }
  return account._tag === "Closed" ? new AccountIsClosed({ accountId }) : account;
};

/** An entry of the user's own open account with that account, or why they have none here. */
export const ownEntry = (
  state: typeof AccountState.Type,
  accountId: AccountId,
  id: EntryId,
  userId: UserId,
) => {
  const account = ownAccount(state, accountId, userId);
  if (account._tag === "AccountIsClosed") return account;
  if (account._tag !== "Open") return new EntryNotFound({ entryId: id });
  const entry = pastEntry(account.entries, placeOf(id));
  if (entry !== undefined) return { _tag: "Found" as const, account, entry };
  return pastDistribution(account.distributions, placeOf(id)) === undefined
    ? new EntryNotFound({ entryId: id })
    : new EntryIsDistribution({ entryId: id });
};

type MovesMoney =
  | RecordMoneyIn
  | RecordMoneyOut
  | EarmarkMoney
  | ReleaseEarmark
  | MoveEarmark
  | DistributeMoney;

/** Why an entry can't have the date and note it was asked for. */
export const accountEntryRefusal = (opened: string, cmd: EntryRequest, today: Today) => {
  const refusal = entryRefusal(cmd, today);
  if (refusal !== undefined) return refusal;
  return isAfter(opened, cmd.date) ? new DateBeforeOpening({ date: cmd.date, opened }) : undefined;
};

/** The user's own open account, or why no money can be recorded on it. */
export const accountFor = (
  state: typeof AccountState.Type,
  cmd: MovesMoney,
  userId: UserId,
  today: Today,
) => {
  const account = ownAccount(state, cmd.accountId, userId);
  if (account._tag !== "Open") return account;
  return amountRefusal(cmd.amount) ?? accountEntryRefusal(account.opened, cmd, today) ?? account;
};

/**
 * Whether a balance and what is earmarked in it, both sums of whole amounts, are exact, with what is
 * left unallocated. One comparison is one case for the prover, where three would be many.
 */
export const areExact = (balance: number, earmarked: number) =>
  Math.max(Math.abs(balance), Math.abs(earmarked), Math.abs(balance - earmarked)) <=
  Number.MAX_SAFE_INTEGER;

/** What reversing a change to one bucket or goal does to it, and whether the account can then be exact. */
export const earmarkReversal = (
  account: typeof Open.Type,
  changed: typeof EarmarkChange.Type,
  balanceAfter: number,
) => {
  const reversed = reversalOf(account, changed);
  const earmarkedAfter = account.earmarked + reversed.change;
  return { ...reversed, earmarkedAfter, exact: areExact(balanceAfter, earmarkedAfter) };
};

/** One part of that. The proof of a transfer's reversal can take over a part, but not look inside. */
export const partOf = <Part extends keyof ReturnType<typeof earmarkReversal>>(
  reversal: ReturnType<typeof earmarkReversal>,
  part: Part,
) => reversal[part];

/** What reversing an entry of one bucket or goal, or none, does to its account, or why it can't be exact. */
export const reversalOn = (account: typeof Open.Type, entry: typeof PastEntry.Type) => {
  const change = 0 - entry.change;
  const balanceAfter = account.balance + change;
  const refusal = new BalanceTooLarge({ balance: account.balance, amount: change });
  if (entry.earmark === undefined) {
    return areExact(balanceAfter, account.earmarked)
      ? { _tag: "Reversed" as const, does: { change, balanceAfter } }
      : refusal;
  }
  const reversal = earmarkReversal(account, entry.earmark, balanceAfter);
  if (!partOf(reversal, "exact")) return refusal;
  const earmark = {
    ...purposeOf(entry.earmark),
    change: partOf(reversal, "change"),
    notTakenBack: partOf(reversal, "notTakenBack"),
    heldAfter: partOf(reversal, "heldAfter"),
    earmarkedAfter: partOf(reversal, "earmarkedAfter"),
  };
  return { _tag: "Reversed" as const, does: { change, balanceAfter, earmark } };
};

/** What reversing an entry of two purposes does to its account, or why it can't be exact. */
const moveReversalOn = (
  account: typeof Open.Type,
  entry: typeof PastEntry.Type,
  to: typeof EarmarkChange.Type,
  from: typeof EarmarkChange.Type,
) => {
  const change = 0 - entry.change;
  const balanceAfter = account.balance + change;
  const earmark = reversalOf(account, to);
  const otherEarmark = reversalOf(account, from);
  // Together first: they cancel out, and one alone could pass the largest exact number.
  const together = earmark.change + otherEarmark.change;
  const earmarkedAfter = account.earmarked + together;
  return isExact(together) && areExact(balanceAfter, earmarkedAfter)
    ? {
        _tag: "Reversed" as const,
        does: {
          change,
          balanceAfter,
          earmark: { ...earmark, earmarkedAfter },
          otherEarmark: { ...otherEarmark, earmarkedAfter },
        },
      }
    : new BalanceTooLarge({ balance: account.balance, amount: change });
};

/** How much of an amount a bucket or goal can cover with what it holds in the account. */
const coveredBy = (held: number, amount: number) => (held < amount ? held : amount);

/** What money that arrives does to an account, or why that can't be exact. */
export const moneyInTo = (account: typeof Open.Type, amount: number) => {
  const balanceAfter = account.balance + whole(amount);
  return areExact(balanceAfter, account.earmarked)
    ? { _tag: "Moved" as const, does: { amount, balanceAfter } }
    : new BalanceTooLarge({ balance: account.balance, amount });
};

/** What money that leaves does to an account and the purpose it names, or why it can't leave. */
export const moneyOutOf = (account: typeof Open.Type, amount: number, purpose: Purpose) => {
  if (amount > account.balance) {
    return new BalanceExceeded({ balance: account.balance, amount });
  }
  const does = { amount, balanceAfter: account.balance - whole(amount) };
  if (isTwoPurposes(purpose)) return new NotOnePurpose();
  if (isNoPurpose(purpose)) return { _tag: "Moved" as const, does };
  const closed = closedRefusal(account.closedBuckets, purpose);
  if (closed !== undefined) return closed;
  const held = heldFor(account.earmarks, purpose);
  if (held === 0) return { _tag: "Moved" as const, does };
  const taken = coveredBy(held, whole(amount));
  const earmark = outcomeOf(account, { ...purpose, change: 0 - taken });
  return { _tag: "Moved" as const, does: { ...does, earmark } };
};

/** What an account remembers of an entry's part in a debt. */
const debtEntryOf = ({ debt }: { readonly debt?: typeof DebtSide.Type }) =>
  debt === undefined ? {} : { debtEntryId: debt.entryId };

/** The account once an entry was recorded on it. */
const withEntry = (
  account: typeof AccountState.Type,
  place: number,
  entry: typeof PastEntry.Type,
  balanceAfter: number,
) =>
  account._tag === "Open"
    ? {
        ...account,
        balance: balanceAfter,
        entries: withPastEntry(account.entries, String(place), entry),
      }
    : account;

/** The open account once an entry changed what a bucket or goal holds in it. */
const withEarmark = (
  account: typeof Open.Type,
  changed: Purpose & { readonly heldAfter: number; readonly earmarkedAfter: number },
) => ({
  ...account,
  earmarked: changed.earmarkedAfter,
  earmarks: withHeld(account.earmarks, changed, changed.heldAfter),
});

/** The open account once an entry changed its balance and, for some, what one purpose or two hold. */
const withMovement = (
  account: typeof Open.Type,
  place: number,
  entry: {
    readonly change: number;
    readonly date: string;
    readonly otherEntryId?: EntryId;
    readonly debtEntryId?: EntryId;
  },
  { balanceAfter, earmark, otherEarmark }: EntryOutcome,
) => {
  if (earmark === undefined) return withEntry(account, place, entry, balanceAfter);
  const changed = withEarmark(account, earmark);
  const change = changeIn(earmark);
  if (otherEarmark === undefined) {
    return withEntry(changed, place, { ...entry, earmark: change }, balanceAfter);
  }
  const otherChange = changeIn(otherEarmark);
  return withEntry(
    withEarmark(changed, otherEarmark),
    place,
    { ...entry, earmark: change, otherEarmark: otherChange },
    balanceAfter,
  );
};

export class Account extends Domain.Aggregate("Account", {
  id: AccountId,
  state: AccountState,
  initial: { _tag: "Unopened" },
  commands: [RecordMoneyIn, RecordMoneyOut, ReconcileAccount, ReverseEntry, ReleaseEarmark],
  events: [
    AccountOpened,
    AccountRenamed,
    AccountClosed,
    MoneyEarmarked,
    EarmarkMoved,
    BucketClosedInAccount,
    GoalAbandonedInAccount,
    TransferSent,
    TransferReceived,
    MoneyDistributed,
    DistributionReversed,
  ],
  keyOf: (cmd) => (cmd._tag === "ReverseEntry" ? accountIdOf(cmd.entryId) : cmd.accountId),
  decide: {
    RecordMoneyIn: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const account = accountFor(state, cmd, userId, today);
      if (account._tag !== "Open") return yield* account;
      const moved = moneyInTo(account, cmd.amount);
      if (moved._tag !== "Moved") return yield* moved;
      return [new MoneyInRecorded({ ...moved.does, ...entryOf(cmd, userId, agentId) })];
    }),
    RecordMoneyOut: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const account = accountFor(state, cmd, userId, today);
      if (account._tag !== "Open") return yield* account;
      const moved = moneyOutOf(account, cmd.amount, purposeOf(cmd));
      if (moved._tag !== "Moved") return yield* moved;
      return [new MoneyOutRecorded({ ...moved.does, ...entryOf(cmd, userId, agentId) })];
    }),
    ReconcileAccount: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const account = ownAccount(state, cmd.accountId, userId);
      if (account._tag !== "Open") return yield* account;
      if (!isExact(cmd.balance)) return yield* new InexactAmount({ amount: cmd.balance });
      const refusal = accountEntryRefusal(account.opened, cmd, today);
      if (refusal !== undefined) return yield* refusal;
      const { earliest } = today;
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
        return yield* new EntryIsTransfer({
          entryId: cmd.entryId,
          otherEntryId: entry.otherEntryId,
        });
      }
      if (entry.debtEntryId !== undefined) {
        return yield* new EntryIsForDebt({ entryId: cmd.entryId, debtEntryId: entry.debtEntryId });
      }
      if (entry.reversedBy !== undefined) {
        return yield* new EntryAlreadyReversed({
          entryId: cmd.entryId,
          reversedBy: entryId(id, entry.reversedBy),
        });
      }
      const refusal = noteRefusal(cmd);
      if (refusal !== undefined) return yield* refusal;
      const reversed =
        entry.earmark === undefined || entry.otherEarmark === undefined
          ? reversalOn(account, entry)
          : moveReversalOn(account, entry, entry.earmark, entry.otherEarmark);
      if (reversed._tag !== "Reversed") return yield* reversed;
      return [
        new EntryReversed({
          reverses: cmd.entryId,
          ...reversed.does,
          ...entryOf({ ...cmd, date: entry.date }, userId, agentId),
        }),
      ];
    }),
    ReleaseEarmark: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const account = accountFor(state, cmd, userId, today);
      if (account._tag !== "Open") return yield* account;
      const purpose = purposeOf(cmd);
      if (isNoPurpose(purpose) || isTwoPurposes(purpose)) return yield* new NotOnePurpose();
      const closed = closedRefusal(account.closedBuckets, purpose);
      if (closed !== undefined) return yield* closed;
      const held = heldFor(account.earmarks, purpose);
      if (cmd.amount > held) {
        return yield* new EarmarkExceeded({ ...purpose, held, amount: cmd.amount });
      }
      return [
        new EarmarkReleased({
          ...purpose,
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
      closedBuckets: [],
      entries: withPastEntry(HashMap.empty(), String(seq), {
        change: e.openingBalance,
        date: e.date,
      }),
    }),
    AccountRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    AccountClosed: (s) => (s._tag === "Open" ? { _tag: "Closed" as const, ownerId: s.ownerId } : s),
    MoneyInRecorded: (s, e, { seq }) =>
      withEntry(s, seq, { change: e.amount, date: e.date, ...debtEntryOf(e) }, e.balanceAfter),
    MoneyOutRecorded: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const change = 0 - whole(e.amount);
      return withMovement(s, seq, { change, date: e.date, ...debtEntryOf(e) }, e);
    },
    TransferSent: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const { otherSide, date } = e;
      const change = 0 - whole(e.amount);
      return withMovement(s, seq, { change, date, otherEntryId: otherSide.entryId }, e);
    },
    TransferReceived: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const { otherSide, date } = e;
      return withMovement(s, seq, { change: e.amount, date, otherEntryId: otherSide.entryId }, e);
    },
    AccountReconciled: (s, e, { seq }) =>
      withEntry(s, seq, { change: e.difference, date: e.date }, e.balanceAfter),
    EntryReversed: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const reversed = {
        ...s,
        entries: withReversal(s.entries, placeOf(e.reverses), String(seq)),
      };
      const entry = {
        change: e.change,
        date: e.date,
        ...(e.otherSide === undefined ? {} : { otherEntryId: e.otherSide.entryId }),
        ...debtEntryOf(e),
      };
      return withMovement(reversed, seq, entry, e);
    },
    MoneyEarmarked: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const earmark = changeIn({ ...purposeOf(e), change: e.amount });
      return withEntry(withEarmark(s, e), seq, { change: 0, date: e.date, earmark }, s.balance);
    },
    EarmarkReleased: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const earmark = changeIn({ ...purposeOf(e), change: 0 - whole(e.amount) });
      return withEntry(withEarmark(s, e), seq, { change: 0, date: e.date, earmark }, s.balance);
    },
    MoneyDistributed: (s, e, { seq }) =>
      s._tag === "Open"
        ? {
            ...s,
            balance: e.balanceAfter,
            earmarked: e.earmarkedAfter,
            earmarks: withAllHeld(s.earmarks, e.earmarks),
            distributions: withDistribution(s.distributions, String(seq), pastDistributionOf(e)),
          }
        : s,
    DistributionReversed: (s, e, { seq }) =>
      s._tag === "Open"
        ? {
            ...s,
            balance: e.balanceAfter,
            earmarked: e.earmarkedAfter,
            earmarks: withAllHeld(s.earmarks, e.earmarks),
            distributions: withDistributionReversed(
              s.distributions,
              placeOf(e.reverses),
              String(seq),
            ),
          }
        : s,
    BucketClosedInAccount: (s, e) =>
      s._tag === "Open" ? { ...s, closedBuckets: withClosed(s.closedBuckets, e) } : s,
    GoalAbandonedInAccount: (s, e) =>
      s._tag === "Open" ? { ...s, closedBuckets: withClosed(s.closedBuckets, e) } : s,
    EarmarkMoved: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const earmarkedAfter = s.earmarked;
      const taken = withEarmark(s, { ...e.from, earmarkedAfter });
      return withEntry(
        withEarmark(taken, { ...e.to, earmarkedAfter }),
        seq,
        {
          change: 0,
          date: e.date,
          earmark: changeIn({ ...purposeOf(e.to), change: e.amount }),
          otherEarmark: changeIn({ ...purposeOf(e.from), change: 0 - whole(e.amount) }),
        },
        s.balance,
      );
    },
  },
  reply: {
    RecordMoneyOut: (_, events) => coveredFrom(recorded(events, "MoneyOutRecorded")),
    ReverseEntry: (_, events) => {
      const { earmark, otherEarmark } = recorded(events, "EntryReversed");
      return { notTakenBack: (earmark?.notTakenBack ?? 0) + (otherEarmark?.notTakenBack ?? 0) };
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
        entry.debtEntryId === undefined &&
        after.balance === before.balance - entry.change
      );
    },
    AReleaseTakesItsAmountFromEarmarksAlone: ({ before, after, command }) =>
      command._tag !== "ReleaseEarmark" ||
      (before._tag === "Open" &&
        after._tag === "Open" &&
        after.balance === before.balance &&
        after.earmarked === before.earmarked - whole(command.amount)),
    MoneyOutTakesFromEarmarksOnlyWhatItsPurposeHolds: ({ before, after, command }) => {
      if (command._tag !== "RecordMoneyOut") return true;
      if (before._tag !== "Open" || after._tag !== "Open") return false;
      const purpose = purposeOf(command);
      const held = isNoPurpose(purpose) ? 0 : heldFor(before.earmarks, purpose);
      return after.earmarked === before.earmarked - coveredBy(held, whole(command.amount));
    },
    MoneyInAndReconciliationsLeaveEarmarks: ({ before, after, command }) =>
      (command._tag !== "RecordMoneyIn" && command._tag !== "ReconcileAccount") ||
      (before._tag === "Open" && after._tag === "Open" && after.earmarked === before.earmarked),
    AClosedAccountStaysClosed: ({ before, after }) =>
      before._tag !== "Closed" || after._tag === "Closed",
    AnOpenAccountChangesOnlyForItsOwner: Effect.fn(function* ({ before }) {
      return before._tag !== "Open" || before.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
