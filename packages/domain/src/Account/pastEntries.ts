import * as HashMap from "effect/HashMap";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { EarmarkChange } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";

export const PastEntry = Schema.Struct({
  /** What it did to the balance. */
  change: Amount,
  earmark: Schema.optionalKey(EarmarkChange),
  /** What it did to a second bucket, for an earmark move or the reversal of one. */
  otherEarmark: Schema.optionalKey(EarmarkChange),
  date: CalendarDate,
  /** The ID of its other side, for a transfer or the reversal of one. */
  otherEntryId: Schema.optionalKey(EntryId),
  /** The place of its reversal. */
  reversedBy: Schema.optionalKey(Schema.String),
});

/**
 * What an account remembers of its entries, by place. The place is text, because the
 * prover can follow it out of an entry ID only as text. An account's state is stored as one value of
 * at most 2 MB, so this holds only what a reversal needs.
 */
export const PastEntries = Schema.HashMap(Schema.String, PastEntry);
type PastEntries = typeof PastEntries.Type;

export const pastEntry = (
  entries: PastEntries,
  place: string,
): typeof PastEntry.Type | undefined => Option.getOrUndefined(HashMap.get(entries, place));

export const withPastEntry = (
  entries: PastEntries,
  place: string,
  entry: typeof PastEntry.Type,
): PastEntries => HashMap.set(entries, place, entry);

export const withReversal = (
  entries: PastEntries,
  place: string,
  reversedBy: string,
): PastEntries => HashMap.modify(entries, place, (entry) => ({ ...entry, reversedBy }));
