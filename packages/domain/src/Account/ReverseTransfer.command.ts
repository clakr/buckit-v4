import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { notTakenBack } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";
import { EntryIsDistribution } from "./EntryIsDistribution.rejection.ts";
import { NotMakerOrOwner } from "./NotMakerOrOwner.rejection.ts";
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
    rejects: [
      EntryNotFound,
      AccountIsClosed,
      NotMakerOrOwner,
      NotItsOtherSide,
      EntryIsDistribution,
      EntryAlreadyReversed,
      NoteTooLong,
      BalanceTooLarge,
    ],
    reply: {
      ...recordedReply,
      // Always there for this command. They are optional because a reused request ID can be answered
      // with another command's reply.
      notTakenBack: Schema.optionalKey(notTakenBack),
      otherNotTakenBack: Schema.optionalKey(notTakenBack),
    },
  },
  {
    description:
      "Cancel a wrong transfer, or the reversal of one, on both accounts at once. Takes both of its entries, in either order. An earmark that moved with the money moves back, as far as the bucket or goal still holds it. If that is closed or abandoned, the money stays unallocated.",
  },
) {}
