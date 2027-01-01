import * as Schema from "effect/Schema";
import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { EntryId, entryId } from "../Account/Entry.id.ts";
import { NamedOtherSide, namedOtherSide } from "../Account/namedOtherSide.ts";
import { Amount } from "../Amount.ts";
import { entryFields } from "../Entry.ts";
import type { PastEvent } from "../History/recordedEvents.ts";
import type { DebtId } from "./Debt.id.ts";

export const debtEntryKinds = [
  "debtStarted",
  "debtPaid",
  "debtWrittenOff",
  "debtEntryReversed",
] as const;

/** An entry of a debt, as it is read. */
export const DebtEntry = Schema.Struct({
  entryId: EntryId,
  kind: Schema.Literals(debtEntryKinds),
  amount: Amount.annotate({
    description:
      "In the smallest unit of the debt's currency. For a reversal, it is above zero when it raised what is outstanding and below when it lowered it.",
  }),
  otherSide: Schema.optionalKey(NamedOtherSide).annotate({
    description: "When it went through an account, the entry there.",
  }),
  reverses: Schema.optionalKey(EntryId).annotate({
    description: "The ID of the entry that a reversal cancels.",
  }),
  recordedAt: Schema.String,
  ...entryFields,
});

export const debtEventKinds = [
  "DebtStarted",
  "DebtPaid",
  "DebtWrittenOff",
  "DebtEntryReversed",
] as const;

type DebtEvent = Extract<PastEvent["event"], { readonly _tag: (typeof debtEventKinds)[number] }>;

const isDebtEvent = (event: PastEvent["event"]): event is DebtEvent =>
  debtEventKinds.some((kind) => kind === event._tag);

const whatItRecords = (event: DebtEvent) => {
  switch (event._tag) {
    case "DebtStarted":
      return { kind: "debtStarted", amount: event.amount } as const;
    case "DebtPaid":
      return { kind: "debtPaid", amount: event.amount } as const;
    case "DebtWrittenOff":
      return { kind: "debtWrittenOff", amount: event.amount } as const;
    case "DebtEntryReversed":
      return { kind: "debtEntryReversed", amount: event.change, reverses: event.reverses } as const;
  }
};

/** A recorded event as an entry of its debt, or nothing for an event of anything else. */
export const shownDebtEntry = (
  { event, place, recordedAt }: PastEvent,
  debtId: DebtId,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
): typeof DebtEntry.Type | undefined => {
  if (!isDebtEvent(event)) return undefined;
  const otherSide = "otherSide" in event ? event.otherSide : undefined;
  return {
    entryId: entryId(debtId, place),
    ...whatItRecords(event),
    ...(otherSide === undefined ? {} : { otherSide: namedOtherSide(otherSide, accounts) }),
    date: event.date,
    recordedAt,
    userId: event.userId,
    agentId: event.agentId,
    ...(event.note === undefined ? {} : { note: event.note }),
  };
};
