import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountIsClosed } from "../Account/AccountIsClosed.rejection.ts";
import { BalanceTooLarge } from "../Account/BalanceTooLarge.rejection.ts";
import { notTakenBack } from "../Account/earmarks.ts";
import { EntryId } from "../Account/Entry.id.ts";
import { EntryIsDistribution } from "../Account/EntryIsDistribution.rejection.ts";
import { NotMakerOrOwner } from "../Account/NotMakerOrOwner.rejection.ts";
import { OtherSide } from "../Account/otherSide.ts";
import {
  EntryAlreadyReversed,
  EntryNotFound,
  EntryReversed,
} from "../Account/ReverseEntry.command.ts";
import { Amount } from "../Amount.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";

export class DebtEntryReversed extends Domain.Event("DebtEntryReversed", {
  ownerId: UserId,
  reverses: EntryId,
  /** What it did to the outstanding amount. */
  change: Amount,
  outstandingAfter: Amount,
  /** When the entry it reverses went through an account. */
  otherSide: Schema.optionalKey(OtherSide),
  ...entryFields,
}) {}

export class AccountEntryDiffers extends Domain.Rejection(
  "AccountEntryDiffers",
  { entryId: EntryId, accountEntryId: Schema.optionalKey(EntryId) },
  {
    description:
      "The entry is reversed only together with the one on the account it went through, whose ID is returned. Without an ID, it went through no account.",
  },
) {}

export class LaterEntriesRemain extends Domain.Rejection(
  "LaterEntriesRemain",
  { outstanding: Amount, change: Amount },
  {
    description:
      "Payments or a write-off count on this entry: without it, less than nothing would be outstanding. Reverse those first.",
  },
) {}

export class ReverseDebtEntry extends Domain.Command(
  "ReverseDebtEntry",
  {
    middleware: [Session],
    input: {
      entryId: EntryId.annotate({
        description: "The ID of the debt's wrong entry, as read_debt shows it.",
      }),
      accountEntryId: Schema.optionalKey(EntryId),
      note: entryInput.note,
    },
    events: [DebtEntryReversed, EntryReversed],
    rejects: [
      EntryNotFound,
      AccountEntryDiffers,
      EntryIsDistribution,
      EntryAlreadyReversed,
      NoteTooLong,
      LaterEntriesRemain,
      AccountIsClosed,
      NotMakerOrOwner,
      BalanceTooLarge,
    ],
    reply: { ...recordedReply, notTakenBack: Schema.optionalKey(notTakenBack) },
  },
  {
    description:
      "Cancel a wrong entry of a debt with a new entry that points to it and has the same date: a payment, a write-off, a reversal, or the start of a debt that should never have been recorded. What it did to an account is reversed with it. Reversing the start leaves nothing outstanding, and needs its payments and write-off to be reversed first.",
  },
) {}
