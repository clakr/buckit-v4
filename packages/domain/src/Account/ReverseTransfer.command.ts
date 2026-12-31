import * as Domain from "@alchemy.run/domain";
import { entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { EntryId } from "./Entry.id.ts";
import { EntryAlreadyReversed, EntryNotFound, EntryReversed } from "./ReverseEntry.command.ts";

export class NotItsOtherSide extends Domain.Rejection(
  "NotItsOtherSide",
  { entryId: EntryId, otherEntryId: EntryId },
  { description: "The two entries are not the two sides of one transfer." },
) {}

export class ReverseTransfer extends Domain.Command(
  "ReverseTransfer",
  {
    middleware: [Session],
    input: { entryId: EntryId, otherEntryId: EntryId, note: entryInput.note },
    events: [EntryReversed],
    rejects: [EntryNotFound, NotItsOtherSide, EntryAlreadyReversed, NoteTooLong, BalanceTooLarge],
    reply: recordedReply,
  },
  {
    description:
      "Cancel a wrong transfer, or the reversal of one, on both accounts at once. Takes both of its entries, in either order.",
  },
) {}
