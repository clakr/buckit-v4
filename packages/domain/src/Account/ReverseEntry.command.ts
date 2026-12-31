import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { earmarkedFields } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";
import { OtherSide } from "./otherSide.ts";
import { EarmarkChange } from "./pastEntries.ts";

const notTakenBack = Amount.annotate({
  description:
    "How much of the reversed entry's earmark couldn't be taken back, because the bucket no longer held it.",
});

export class EntryReversed extends Domain.Event("EntryReversed", {
  reverses: EntryId,
  change: Amount,
  balanceAfter: Amount,
  /** What it did to a bucket, when the entry it reverses did something to one. */
  earmark: Schema.optionalKey(
    Schema.Struct({ ...EarmarkChange.fields, notTakenBack, ...earmarkedFields }),
  ),
  /** When the entry it reverses has another side. */
  otherSide: Schema.optionalKey(OtherSide),
  ...entryFields,
}) {}

export class EntryNotFound extends Domain.Rejection(
  "EntryNotFound",
  { entryId: EntryId },
  { description: "None of the user's accounts has an entry with this ID." },
) {}

export class EntryAlreadyReversed extends Domain.Rejection(
  "EntryAlreadyReversed",
  { entryId: EntryId, reversedBy: EntryId },
  {
    description:
      "An entry can be reversed only once. The ID of its reversal is returned. If that reversal was itself reversed, the entry counts again: to cancel it once more, reverse the latest reversal instead.",
  },
) {}

export class EntryIsTransfer extends Domain.Rejection(
  "EntryIsTransfer",
  { entryId: EntryId, otherEntryId: EntryId },
  {
    description:
      "The entry is one side of a transfer, or of the reversal of one. It is reversed only together with the other side, whose ID is returned.",
  },
) {}

export class ReverseEntry extends Domain.Command(
  "ReverseEntry",
  {
    middleware: [Session],
    input: {
      entryId: EntryId.annotate({ description: "The ID of the wrong entry, as listed." }),
      note: entryInput.note,
    },
    events: [EntryReversed],
    rejects: [EntryNotFound, EntryIsTransfer, EntryAlreadyReversed, NoteTooLong, BalanceTooLarge],
    reply: { notTakenBack },
  },
  {
    description:
      "Cancel a wrong entry of any kind with a new entry that points to it and has the same date. Reversing an earmark takes back only what the bucket still holds. A reversal can leave the account overdrawn or over-earmarked.",
  },
) {}
