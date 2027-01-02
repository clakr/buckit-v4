import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Schema from "effect/Schema";
import { Amount, isExact, whole } from "../Amount.ts";
import { amountRefusal } from "../amountRefusal.ts";
import { BucketClosedInAccount } from "../Bucket/BucketClosedInAccount.event.ts";
import { CalendarDate, isAfter, type Today, todayFor } from "../CalendarDate.ts";
import { CanUsePurpose } from "../CanUsePurpose.context.ts";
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
import { NotOwner } from "../NotOwner.rejection.ts";
import {
  PurposeKey,
  isNoPurpose,
  isTwoPurposes,
  type Purpose,
  purposeKey,
  purposeOf,
} from "../Purpose.ts";
import { recorded } from "../recorded.ts";
import {
  isOn,
  addedList,
  membersField,
  notShared,
  sharingFields,
  withInvitationEnded,
  withInvited,
  withJoined,
  withLeft,
  withNewOwner,
} from "../Sharing/members.ts";
import { sharingEvents } from "../Sharing/sharingEvents.ts";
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
  isDistribution,
  pastDistributionOf,
  withAllHeld,
  withAllParts,
  withDistribution,
  withDistributionReversed,
} from "./distributions.ts";
import { EarmarkMoney, MoneyEarmarked } from "./EarmarkMoney.command.ts";
import { EarmarkReleased } from "./EarmarkReleased.event.ts";
import {
  ClosedPurposes,
  type EarmarkChange,
  type EarmarkOutcome,
  Earmarks,
  changeIn,
  closedRefusal,
  type EntryOutcome,
  type GivenChange,
  heldFor,
  leftAfter,
  outcomeOf,
  reversalOf,
  withClosed,
  withHeld,
} from "./earmarks.ts";
import { accountIdOf, type EntryId, entryId, placeOf } from "./Entry.id.ts";
import { EntryIsDistribution } from "./EntryIsDistribution.rejection.ts";
import { EarmarkMoved, type MoveEarmark } from "./MoveEarmark.command.ts";
import { NotMakerOrOwner } from "./NotMakerOrOwner.rejection.ts";
import { AccountOpened } from "./OpenAccount.command.ts";
import { openerOf, isOwnEnough, partOfUser, partsKept, partsTaken, withParts } from "./parts.ts";
import {
  PastEntries,
  type PastEntry,
  pastEntry,
  withPastEntry,
  withReversal,
} from "./pastEntries.ts";
import { PurposeLeftInAccount } from "./PurposeLeftInAccount.event.ts";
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

export const openAccountState = Schema.TaggedStruct("Open", {
  ownerId: UserId,
  ...sharingFields,
  name: Schema.String,
  opened: CalendarDate,
  currency: Currency,
  decimals: Schema.Int,
  balance: Amount,
  /** What all its buckets and goals hold together. */
  earmarked: Amount,
  earmarks: Earmarks,
  ...partsKept,
  /** What nobody on the account is on any more, until money is set aside for it again. */
  left: addedList(PurposeKey),
  /** Abandoned goals too. Stored accounts have it under this name. */
  closedBuckets: ClosedPurposes,
  entries: PastEntries,
  /** Missing in accounts stored before there were distributions. */
  distributions: PastDistributions.pipe(
    Schema.withDecodingDefaultTypeKey(Effect.succeed(HashMap.empty())),
  ),
});

const AccountState = Schema.Union([
  Schema.TaggedStruct("Unopened", {}),
  openAccountState,
  Schema.TaggedStruct("Closed", { ownerId: UserId, ...membersField }),
]);

/** The open account that the user is on, as its owner or a member, or why they have none here. */
export const usableAccount = (
  account: typeof AccountState.Type,
  accountId: AccountId,
  userId: UserId,
) => {
  if (account._tag === "Unopened" || !isOn(account, userId)) {
    return new AccountNotFound({ account: accountId, similar: [] });
  }
  return account._tag === "Closed" ? new AccountIsClosed({ accountId }) : account;
};

/** The user's own open account, or why they have none here. */
export const ownAccount = (
  account: typeof AccountState.Type,
  accountId: AccountId,
  userId: UserId,
) => {
  const shared = usableAccount(account, accountId, userId);
  return shared._tag === "Open" && shared.ownerId !== userId ? new NotOwner() : shared;
};

/** Who made an entry that the account remembers. */
export const makerOf = (
  account: typeof openAccountState.Type,
  { madeBy }: { readonly madeBy?: UserId },
): UserId => madeBy ?? openerOf(account);

/** Whether a user can reverse an entry of the account: its own maker and the account's owner can. */
export const canReverse = (
  account: typeof openAccountState.Type,
  entry: { readonly madeBy?: UserId },
  userId: UserId,
): boolean => account.ownerId === userId || makerOf(account, entry) === userId;

/** An entry that the user can reverse with its open account, or why they have none here. */
export const reversibleEntry = (
  state: typeof AccountState.Type,
  accountId: AccountId,
  id: EntryId,
  userId: UserId,
) => {
  const account = usableAccount(state, accountId, userId);
  if (account._tag === "AccountIsClosed") return account;
  if (account._tag !== "Open") return new EntryNotFound({ entryId: id });
  const entry = pastEntry(account.entries, placeOf(id));
  if (entry !== undefined) {
    return canReverse(account, entry, userId)
      ? { _tag: "Found" as const, account, entry }
      : new NotMakerOrOwner({ entryId: id });
  }
  return !isDistribution(account.distributions, placeOf(id))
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

/** The open account that the user is on, or why no money can be recorded on it. */
export const accountFor = (
  state: typeof AccountState.Type,
  cmd: MovesMoney,
  userId: UserId,
  today: Today,
) => {
  const account = usableAccount(state, cmd.accountId, userId);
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

/**
 * What reversing a change to one bucket or goal does to it, and whether the account can then be exact.
 * An entry that changed another one too has that reversed at the same time.
 */
export const earmarkReversal = (
  account: typeof openAccountState.Type,
  changed: typeof EarmarkChange.Type,
  balanceAfter: number,
  by: Parameters<typeof reversalOf>[2],
  other?: typeof EarmarkChange.Type,
) => {
  const reversed = reversalOf(account, changed, by);
  // Together first: they cancel out, and one alone could pass the largest exact number.
  const together =
    reversed.change + (other === undefined ? 0 : reversalOf(account, other, by).change);
  const earmarkedAfter = account.earmarked + together;
  const exact = isExact(together) && areExact(balanceAfter, earmarkedAfter);
  return { ...reversed, earmarkedAfter, exact };
};

/** One part of that. A proof can take over a part, but not look inside. */
export const partOf = <Part extends keyof ReturnType<typeof earmarkReversal>>(
  reversal: ReturnType<typeof earmarkReversal>,
  part: Part,
) => reversal[part];

/** That reversal as an entry records it. */
const recordedReversal = (purpose: Purpose, reversal: ReturnType<typeof earmarkReversal>) => ({
  ...purposeOf(purpose),
  change: partOf(reversal, "change"),
  ...(partOf(reversal, "isOwn") ? {} : { parts: partOf(reversal, "parts") }),
  notTakenBack: partOf(reversal, "notTakenBack"),
  heldAfter: partOf(reversal, "heldAfter"),
  earmarkedAfter: partOf(reversal, "earmarkedAfter"),
});

/** What reversing an entry of one bucket or goal, or none, does to its account, or why it can't be exact. */
export const reversalOn = (
  account: typeof openAccountState.Type,
  entry: typeof PastEntry.Type,
  userId: UserId,
) => {
  const change = 0 - entry.change;
  const balanceAfter = account.balance + change;
  const refusal = new BalanceTooLarge({ balance: account.balance, amount: change });
  if (entry.earmark === undefined) {
    return areExact(balanceAfter, account.earmarked)
      ? { _tag: "Reversed" as const, does: { change, balanceAfter } }
      : refusal;
  }
  const by = { madeBy: makerOf(account, entry), reversedBy: userId };
  const reversal = earmarkReversal(account, entry.earmark, balanceAfter, by);
  if (!partOf(reversal, "exact")) return refusal;
  const earmark = recordedReversal(entry.earmark, reversal);
  return { _tag: "Reversed" as const, does: { change, balanceAfter, earmark } };
};

/** What reversing an entry of two purposes does to its account, or why it can't be exact. */
const moveReversalOn = (
  account: typeof openAccountState.Type,
  entry: typeof PastEntry.Type,
  to: typeof EarmarkChange.Type,
  from: typeof EarmarkChange.Type,
  userId: UserId,
) => {
  const change = 0 - entry.change;
  const balanceAfter = account.balance + change;
  const by = { madeBy: makerOf(account, entry), reversedBy: userId };
  const reversal = earmarkReversal(account, to, balanceAfter, by, from);
  if (!partOf(reversal, "exact")) {
    return new BalanceTooLarge({ balance: account.balance, amount: change });
  }
  const earmark = recordedReversal(to, reversal);
  const otherEarmark = recordedReversal(from, earmarkReversal(account, from, balanceAfter, by, to));
  return { _tag: "Reversed" as const, does: { change, balanceAfter, earmark, otherEarmark } };
};

/** How much of an amount a bucket or goal can cover with what it holds in the account. */
const coveredBy = (held: number, amount: number) => (held < amount ? held : amount);

/** What money that arrives does to an account, or why that can't be exact. */
export const moneyInTo = (account: typeof openAccountState.Type, amount: number) => {
  const balanceAfter = account.balance + whole(amount);
  return areExact(balanceAfter, account.earmarked)
    ? { _tag: "Moved" as const, does: { amount, balanceAfter } }
    : new BalanceTooLarge({ balance: account.balance, amount });
};

/** Who takes money out, and whether they can spend what others set aside for the purpose it names. */
export interface Spender {
  readonly userId: UserId;
  readonly canUsePurpose: boolean;
}

/** What money that leaves does to an account and the purpose it names, or why it can't leave. */
export const moneyOutOf = (
  account: typeof openAccountState.Type,
  amount: number,
  purpose: Purpose,
  { userId, canUsePurpose }: Spender,
) => {
  if (amount > account.balance) {
    return new BalanceExceeded({ balance: account.balance, amount });
  }
  const does = { amount, balanceAfter: account.balance - whole(amount) };
  if (isTwoPurposes(purpose)) return new NotOnePurpose();
  if (isNoPurpose(purpose)) return { _tag: "Moved" as const, does };
  const closed = closedRefusal(account.closedBuckets, purpose);
  if (closed !== undefined) return closed;
  const held = heldFor(account.earmarks, purpose);
  const usable = canUsePurpose ? held : Math.min(partOfUser(account, purpose, held, userId), held);
  if (usable === 0) return { _tag: "Moved" as const, does };
  const taken = coveredBy(usable, whole(amount));
  const earmark = {
    ...outcomeOf(account, { ...purpose, change: 0 - taken }),
    ...(isOwnEnough(account, purpose, held, userId, taken)
      ? {}
      : { parts: partsTaken(account, purpose, held, userId, taken) }),
  };
  return { _tag: "Moved" as const, does: { ...does, earmark } };
};

/** What an account remembers of an entry's part in a debt. */
const debtEntryOf = ({ debt }: { readonly debt?: typeof DebtSide.Type }) =>
  debt === undefined ? {} : { debtEntryId: debt.entryId };

/** An entry as the account remembers it, with who made it when that isn't who opened the account. */
export const madeBy = (
  account: typeof openAccountState.Type,
  userId: UserId,
  entry: typeof PastEntry.Type,
): typeof PastEntry.Type => (userId === openerOf(account) ? entry : { ...entry, madeBy: userId });

/** The account once an entry was recorded on it. */
const withEntry = (
  account: typeof AccountState.Type,
  place: number,
  userId: UserId,
  entry: typeof PastEntry.Type,
  balanceAfter: number,
) =>
  account._tag === "Open"
    ? {
        ...account,
        balance: balanceAfter,
        entries: withPastEntry(account.entries, String(place), madeBy(account, userId, entry)),
      }
    : account;

/** The open account once an entry changed what a bucket or goal holds in it. */
const withEarmark = (
  account: typeof openAccountState.Type,
  userId: UserId,
  changed: GivenChange & Pick<typeof EarmarkOutcome.Type, "heldAfter" | "earmarkedAfter">,
) => ({
  ...account,
  left: leftAfter(account.left, changed),
  others: withParts(account, {
    purpose: purposeOf(changed),
    change: changed.change,
    parts: changed.parts,
    userId,
  }),
  earmarked: changed.earmarkedAfter,
  earmarks: withHeld(account.earmarks, changed, changed.heldAfter),
});

/** The open account once an entry changed its balance and, for some, what one purpose or two hold. */
const withMovement = (
  account: typeof openAccountState.Type,
  place: number,
  userId: UserId,
  entry: {
    readonly change: number;
    readonly date: string;
    readonly otherEntryId?: EntryId;
    readonly debtEntryId?: EntryId;
  },
  { balanceAfter, earmark, otherEarmark }: EntryOutcome,
) => {
  if (earmark === undefined) return withEntry(account, place, userId, entry, balanceAfter);
  const changed = withEarmark(account, userId, earmark);
  const change = changeIn(earmark);
  if (otherEarmark === undefined) {
    return withEntry(changed, place, userId, { ...entry, earmark: change }, balanceAfter);
  }
  const otherChange = changeIn(otherEarmark);
  return withEntry(
    withEarmark(changed, userId, otherEarmark),
    place,
    userId,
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
    PurposeLeftInAccount,
    ...sharingEvents,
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
      const moved = moneyOutOf(account, cmd.amount, purposeOf(cmd), {
        userId,
        canUsePurpose: yield* CanUsePurpose,
      });
      if (moved._tag !== "Moved") return yield* moved;
      return [new MoneyOutRecorded({ ...moved.does, ...entryOf(cmd, userId, agentId) })];
    }),
    ReconcileAccount: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const account = usableAccount(state, cmd.accountId, userId);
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
      const found = reversibleEntry(state, id, cmd.entryId, userId);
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
          ? reversalOn(account, entry, userId)
          : moveReversalOn(account, entry, entry.earmark, entry.otherEarmark, userId);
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
      const setAsideBy = cmd.setAsideBy ?? userId;
      if (setAsideBy !== userId && account.ownerId !== userId) return yield* new NotOwner();
      const part = Math.min(partOfUser(account, purpose, held, setAsideBy), held);
      if (cmd.amount > part) {
        return yield* new EarmarkExceeded({ ...purpose, held: part, amount: cmd.amount });
      }
      return [
        new EarmarkReleased({
          ...purpose,
          amount: cmd.amount,
          ...(setAsideBy === userId
            ? {}
            : { parts: [{ userId: setAsideBy, change: 0 - whole(cmd.amount) }] }),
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
      ...notShared,
      openerId: null,
      others: [],
      left: [],
      closedBuckets: [],
      distributions: HashMap.empty(),
      entries: withPastEntry(HashMap.empty(), String(seq), {
        change: e.openingBalance,
        date: e.date,
      }),
    }),
    AccountRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    AccountClosed: (s) =>
      s._tag === "Open" ? { _tag: "Closed" as const, ownerId: s.ownerId, members: s.members } : s,
    MoneyInRecorded: (s, e, { seq }) =>
      withEntry(
        s,
        seq,
        e.userId,
        { change: e.amount, date: e.date, ...debtEntryOf(e) },
        e.balanceAfter,
      ),
    MoneyOutRecorded: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const change = 0 - whole(e.amount);
      return withMovement(s, seq, e.userId, { change, date: e.date, ...debtEntryOf(e) }, e);
    },
    TransferSent: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const { otherSide, date } = e;
      const change = 0 - whole(e.amount);
      return withMovement(s, seq, e.userId, { change, date, otherEntryId: otherSide.entryId }, e);
    },
    TransferReceived: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const { otherSide, date } = e;
      return withMovement(
        s,
        seq,
        e.userId,
        { change: e.amount, date, otherEntryId: otherSide.entryId },
        e,
      );
    },
    AccountReconciled: (s, e, { seq }) =>
      withEntry(s, seq, e.userId, { change: e.difference, date: e.date }, e.balanceAfter),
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
      return withMovement(reversed, seq, e.userId, entry, e);
    },
    MoneyEarmarked: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const changed = { ...purposeOf(e), change: e.amount };
      return withEntry(
        withEarmark(s, e.userId, { ...e, ...changed }),
        seq,
        e.userId,
        { change: 0, date: e.date, earmark: changeIn(changed) },
        s.balance,
      );
    },
    EarmarkReleased: (s, e, { seq }) => {
      if (s._tag !== "Open") return s;
      const changed = { ...purposeOf(e), change: 0 - whole(e.amount), parts: e.parts };
      return withEntry(
        withEarmark(s, e.userId, { ...e, ...changed }),
        seq,
        e.userId,
        { change: 0, date: e.date, earmark: changeIn(changed) },
        s.balance,
      );
    },
    MoneyDistributed: (s, e, { seq }) =>
      s._tag === "Open"
        ? {
            ...s,
            balance: e.balanceAfter,
            earmarked: e.earmarkedAfter,
            earmarks: withAllHeld(s.earmarks, e.earmarks),
            left: s.left.filter((key) => !e.earmarks.some((line) => purposeKey(line) === key)),
            others: withAllParts(
              s,
              e.earmarks.map((line) => ({ ...purposeOf(line), change: line.amount })),
              e.userId,
            ),
            distributions: withDistribution(
              s.distributions,
              String(seq),
              pastDistributionOf(e, openerOf(s)),
            ),
          }
        : s,
    DistributionReversed: (s, e, { seq }) =>
      s._tag === "Open"
        ? {
            ...s,
            balance: e.balanceAfter,
            earmarked: e.earmarkedAfter,
            earmarks: withAllHeld(s.earmarks, e.earmarks),
            others: withAllParts(s, e.earmarks, e.userId),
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
      const from = { ...purposeOf(e.from), change: 0 - whole(e.amount), parts: e.from.parts };
      const to = { ...purposeOf(e.to), change: e.amount };
      const taken = withEarmark(s, e.userId, { ...e.from, ...from, earmarkedAfter });
      return withEntry(
        withEarmark(taken, e.userId, { ...e.to, ...to, earmarkedAfter }),
        seq,
        e.userId,
        {
          change: 0,
          date: e.date,
          earmark: changeIn(to),
          otherEarmark: changeIn(from),
        },
        s.balance,
      );
    },
    PurposeLeftInAccount: (s, e) => (s._tag === "Open" ? { ...s, left: withClosed(s.left, e) } : s),
    MemberInvited: (s, e) => (s._tag === "Open" ? withInvited(s, e) : s),
    InvitationCancelled: (s, e) => (s._tag === "Open" ? withInvitationEnded(s, e) : s),
    InvitationDeclined: (s, e) => (s._tag === "Open" ? withInvitationEnded(s, e) : s),
    MemberJoined: (s, e) => (s._tag === "Open" ? withJoined(s, e) : s),
    MemberLeft: (s, e) => (s._tag === "Open" ? withLeft(s, e) : s),
    OwnershipHandedOver: (s, e) =>
      s._tag === "Open" ? { ...withNewOwner(s, e), openerId: openerOf(s) } : s,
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
      const most = before.earmarked - coveredBy(held, whole(command.amount));
      return after.earmarked >= most && after.earmarked <= before.earmarked;
    },
    MoneyInAndReconciliationsLeaveEarmarks: ({ before, after, command }) =>
      (command._tag !== "RecordMoneyIn" && command._tag !== "ReconcileAccount") ||
      (before._tag === "Open" && after._tag === "Open" && after.earmarked === before.earmarked),
    AClosedAccountStaysClosed: ({ before, after }) =>
      before._tag !== "Closed" || after._tag === "Closed",
    // Others can only join it, or close a bucket or goal that holds money in it.
    ABalanceChangesOnlyForSomeoneOnTheAccount: Effect.fn(function* ({ before, after }) {
      return (
        before._tag !== "Open" ||
        (after._tag === "Open" && after.balance === before.balance) ||
        isOn(before, yield* CurrentUser)
      );
    }),
  },
}) {}
