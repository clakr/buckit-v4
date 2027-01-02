import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { UserId } from "../User.id.ts";
import { PastChange } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";

export const PastEntry = Schema.Struct({
  /** What it did to the balance. */
  change: Amount,
  earmark: Schema.optionalKey(PastChange),
  /** What it did to a second bucket or goal, for an earmark move or the reversal of one. */
  otherEarmark: Schema.optionalKey(PastChange),
  date: CalendarDate,
  /** Who made it. Missing when it was the user who opened the account. */
  madeBy: Schema.optionalKey(UserId),
  /** The ID of its other side, for a transfer or the reversal of one. */
  otherEntryId: Schema.optionalKey(EntryId),
  /** The ID of the debt's own entry, for one that lent, borrowed or paid back money, or reversed that. */
  debtEntryId: Schema.optionalKey(EntryId),
  /** The place of its reversal. */
  reversedBy: Schema.optionalKey(Schema.String),
});

/**
 * What an account remembers of its entries, by place. The place is text, because the
 * prover can follow it out of an entry ID only as text. An account's state is stored as one value of
 * at most 2 MB, so this holds only what a reversal needs.
 */
export const PastEntries = Schema.HashMap(Schema.String, PastEntry);

/** What is remembered of entries, by place. */
type Remembered<Entry> = HashMap.HashMap<string, Entry>;

export const pastEntry = <Entry>(entries: Remembered<Entry>, place: string): Entry | undefined =>
  Option.getOrUndefined(HashMap.get(entries, place));

export const withPastEntry = <Entry>(
  entries: Remembered<Entry>,
  place: string,
  entry: Entry,
): Remembered<Entry> => HashMap.set(entries, place, entry);

export const withReversal = <Entry>(
  entries: Remembered<Entry>,
  place: string,
  reversedBy: string,
): Remembered<Entry> => HashMap.modify(entries, place, (entry) => ({ ...entry, reversedBy }));
