import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as HashMap from "effect/HashMap";
import * as Schema from "effect/Schema";
import { EntryId, placeOf } from "../Account/Entry.id.ts";
import { withPastEntry, withReversal } from "../Account/pastEntries.ts";
import { Amount, whole } from "../Amount.ts";
import { CalendarDate, isAfter, type Today, todayFor } from "../CalendarDate.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentTimeZone } from "../CurrentTimeZone.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { entryOf, entryRefusal, type EntryRequest } from "../Entry.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";
import { DateBeforeDebt } from "./DateBeforeDebt.rejection.ts";
import { DebtId } from "./Debt.id.ts";
import { Direction } from "./debtFields.ts";
import { DebtIsSettled } from "./DebtIsSettled.rejection.ts";
import { DebtNotFound } from "./DebtNotFound.rejection.ts";
import { DebtPaid } from "./PayDebt.command.ts";
import { DebtEntryReversed } from "./ReverseDebtEntry.command.ts";
import { DebtStarted } from "./StartDebt.command.ts";
import { DebtWrittenOff, WriteOffDebt } from "./WriteOffDebt.command.ts";

const PastDebtEntry = Schema.Struct({
  /** What it did to the outstanding amount. */
  change: Amount,
  date: CalendarDate,
  /** The ID of its other side, when it went through an account. */
  accountEntryId: Schema.optionalKey(EntryId),
  /** The place of its reversal. */
  reversedBy: Schema.optionalKey(Schema.String),
});

const DebtState = Schema.Union([
  Schema.TaggedStruct("Unstarted", {}),
  Schema.TaggedStruct("Started", {
    ownerId: UserId,
    direction: Direction,
    ...unitFields,
    date: CalendarDate,
    outstanding: Amount,
    /** By place, as an account remembers its own. */
    entries: Schema.HashMap(Schema.String, PastDebtEntry),
  }),
]);

/** The user's own debt, settled or not, or why they have none here. */
export const ownDebt = (debt: typeof DebtState.Type, debtId: DebtId, userId: UserId) =>
  debt._tag === "Unstarted" || debt.ownerId !== userId ? new DebtNotFound({ debtId }) : debt;

/** The user's own debt with something outstanding, or why this can't be recorded on it. */
export const unsettledDebt = (
  state: typeof DebtState.Type,
  cmd: EntryRequest & { readonly debtId: DebtId },
  userId: UserId,
  today: Today,
) => {
  const debt = ownDebt(state, cmd.debtId, userId);
  if (debt._tag !== "Started") return debt;
  if (debt.outstanding === 0) return new DebtIsSettled({ debtId: cmd.debtId });
  const refusal = entryRefusal(cmd, today);
  if (refusal !== undefined) return refusal;
  return isAfter(debt.date, cmd.date)
    ? new DateBeforeDebt({ date: cmd.date, started: debt.date })
    : debt;
};

const accountEntryOf = ({
  otherSide,
}: {
  readonly otherSide?: { readonly entryId: EntryId };
}): { readonly accountEntryId?: EntryId } =>
  otherSide === undefined ? {} : { accountEntryId: otherSide.entryId };

/** The debt once an entry changed what is outstanding. */
const withEntry = (
  debt: typeof DebtState.Type,
  place: number,
  entry: typeof PastDebtEntry.Type,
  outstanding: number,
) =>
  debt._tag === "Started"
    ? { ...debt, outstanding, entries: withPastEntry(debt.entries, String(place), entry) }
    : debt;

export class Debt extends Domain.Aggregate("Debt", {
  id: DebtId,
  state: DebtState,
  initial: { _tag: "Unstarted" },
  commands: [WriteOffDebt],
  events: [DebtStarted, DebtPaid, DebtEntryReversed],
  keyOf: (cmd) => cmd.debtId,
  decide: {
    WriteOffDebt: Effect.fn(function* (state, cmd, { now }) {
      const userId = yield* CurrentUser;
      const agentId = yield* CurrentAgent;
      const today = todayFor(yield* CurrentTimeZone, now);
      const debt = unsettledDebt(state, cmd, userId, today);
      if (debt._tag !== "Started") return yield* debt;
      return [
        new DebtWrittenOff({
          ownerId: debt.ownerId,
          amount: debt.outstanding,
          ...entryOf(cmd, userId, agentId),
        }),
      ];
    }),
  },
  evolve: {
    DebtStarted: (_, e, { seq }) => ({
      _tag: "Started" as const,
      ownerId: e.ownerId,
      direction: e.direction,
      currency: e.currency,
      decimals: e.decimals,
      date: e.date,
      outstanding: e.amount,
      entries: withPastEntry(HashMap.empty(), String(seq), {
        change: e.amount,
        date: e.date,
        ...accountEntryOf(e),
      }),
    }),
    DebtPaid: (s, e, { seq }) =>
      withEntry(
        s,
        seq,
        { change: 0 - whole(e.amount), date: e.date, ...accountEntryOf(e) },
        e.outstandingAfter,
      ),
    DebtWrittenOff: (s, e, { seq }) =>
      withEntry(s, seq, { change: 0 - whole(e.amount), date: e.date }, 0),
    DebtEntryReversed: (s, e, { seq }) =>
      s._tag === "Started"
        ? withEntry(
            { ...s, entries: withReversal(s.entries, placeOf(e.reverses), String(seq)) },
            seq,
            { change: e.change, date: e.date, ...accountEntryOf(e) },
            e.outstandingAfter,
          )
        : s,
  },
  transitions: {
    LessThanNothingIsNeverOutstanding: ({ before, after }) =>
      after._tag === "Unstarted" ||
      after.outstanding >= 0 ||
      (before._tag === "Started" && before.outstanding < 0),
    AWriteOffLeavesNothingOutstanding: ({ before, after, command }) =>
      command._tag !== "WriteOffDebt" ||
      (before._tag === "Started" &&
        before.outstanding !== 0 &&
        after._tag === "Started" &&
        after.outstanding === 0),
    AStartedDebtKeepsWhatItIs: ({ before, after }) =>
      before._tag !== "Started" ||
      (after._tag === "Started" &&
        after.ownerId === before.ownerId &&
        after.direction === before.direction &&
        after.currency === before.currency &&
        after.decimals === before.decimals),
    ADebtChangesOnlyForItsOwner: Effect.fn(function* ({ before }) {
      return before._tag !== "Started" || before.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
