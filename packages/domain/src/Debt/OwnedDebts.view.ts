import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { ContactId } from "../Contact/Contact.id.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";
import { Debt } from "./Debt.aggregate.ts";
import { DebtId } from "./Debt.id.ts";
import { Direction } from "./debtFields.ts";

export const OwnedDebt = Schema.Struct({
  debtId: DebtId,
  contactId: ContactId,
  direction: Direction,
  amount: Amount.annotate({ description: "What was owed when the debt started." }),
  ...unitFields,
  outstanding: Amount.annotate({ description: "What is still owed now." }),
  date: CalendarDate.annotate({ description: "The date the debt started." }),
  note: Schema.optionalKey(Schema.String).annotate({
    description: "The note the debt started with.",
  }),
});

type Owned = Readonly<Record<DebtId, typeof OwnedDebt.Type>>;

const withOutstanding = (debts: Owned, debtId: DebtId, outstanding: number): Owned => {
  const debt = debts[debtId];
  return debt === undefined ? debts : { ...debts, [debtId]: { ...debt, outstanding } };
};

export class OwnedDebts extends Domain.View("OwnedDebts", {
  from: [Debt],
  key: UserId,
  keyOf: {
    DebtStarted: ({ event }) => event.ownerId,
    DebtPaid: ({ event }) => event.ownerId,
    DebtWrittenOff: ({ event }) => event.ownerId,
    DebtEntryReversed: ({ event }) => event.ownerId,
  },
  state: Schema.Record(DebtId, OwnedDebt),
  initial: {},
  evolve: {
    DebtStarted: (debts, e, { source }) => ({
      ...debts,
      [source.id]: {
        debtId: source.id,
        contactId: e.contactId,
        direction: e.direction,
        amount: e.amount,
        currency: e.currency,
        decimals: e.decimals,
        outstanding: e.amount,
        date: e.date,
        ...(e.note === undefined ? {} : { note: e.note }),
      },
    }),
    DebtPaid: (debts, e, { source }) => withOutstanding(debts, source.id, e.outstandingAfter),
    DebtWrittenOff: (debts, _, { source }) => withOutstanding(debts, source.id, 0),
    DebtEntryReversed: (debts, e, { source }) =>
      withOutstanding(debts, source.id, e.outstandingAfter),
  },
}) {}

/** A user's debts, by the date they started. */
export const debtsByDate = (
  owned: Option.Option<Readonly<Record<string, typeof OwnedDebt.Type>>>,
) =>
  Object.values(Option.getOrElse(owned, () => ({}))).sort((a, b) => a.date.localeCompare(b.date));
