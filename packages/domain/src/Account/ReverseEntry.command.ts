import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { EntryId } from "./Entry.id.ts";

export class EntryReversed extends Domain.Event("EntryReversed", {
  reverses: EntryId,
  change: Amount,
  balanceAfter: Amount,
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

export class ReverseEntry extends Domain.Command(
  "ReverseEntry",
  {
    middleware: [Session],
    input: {
      entryId: EntryId.annotate({ description: "The ID of the wrong entry, as listed." }),
      note: entryInput.note,
    },
    events: [EntryReversed],
    rejects: [EntryNotFound, EntryAlreadyReversed, NoteTooLong, BalanceTooLarge],
  },
  {
    description:
      "Cancel a wrong entry of any kind with a new entry that points to it and has the same date. It can leave the account overdrawn.",
  },
) {}
