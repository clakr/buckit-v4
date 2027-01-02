import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { AccountIsClosed } from "./AccountIsClosed.rejection.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { DebtSide } from "./debtSide.ts";
import { EarmarkReversal, notTakenBack } from "./earmarks.ts";
import { EntryId } from "./Entry.id.ts";
import { EntryIsDistribution } from "./EntryIsDistribution.rejection.ts";
import { NotMakerOrOwner } from "./NotMakerOrOwner.rejection.ts";
import { OtherSide } from "./otherSide.ts";

export class EntryReversed extends Domain.Event("EntryReversed", {
  reverses: EntryId,
  change: Amount,
  balanceAfter: Amount,
  /** What it did to a bucket or goal, when the entry it reverses did something to one. */
  earmark: Schema.optionalKey(EarmarkReversal),
  /** What it did to a second bucket or goal, when the entry it reverses changed two. */
  otherEarmark: Schema.optionalKey(EarmarkReversal),
  /** When the entry it reverses has another side. */
  otherSide: Schema.optionalKey(OtherSide),
  /** When the entry it reverses is part of a debt. */
  debt: Schema.optionalKey(DebtSide),
  ...entryFields,
}) {}

export class EntryNotFound extends Domain.Rejection(
  "EntryNotFound",
  { entryId: EntryId },
  { description: "The user has no entry with this ID." },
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

export class EntryIsForDebt extends Domain.Rejection(
  "EntryIsForDebt",
  { entryId: EntryId, debtEntryId: EntryId },
  {
    description:
      "The entry lent, borrowed or paid back money, or reversed that. It is reversed only together with the debt's own entry, whose ID is returned: reverse that one with reverse_debt_entry. On a shared account, only the user whose debt it is can.",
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
    rejects: [
      EntryNotFound,
      AccountIsClosed,
      NotMakerOrOwner,
      EntryIsTransfer,
      EntryIsForDebt,
      EntryIsDistribution,
      EntryAlreadyReversed,
      NoteTooLong,
      BalanceTooLarge,
    ],
    reply: { notTakenBack },
  },
  {
    description:
      "Cancel a wrong entry of an account with a new entry that points to it and has the same date. Reversing an earmark takes back only what the bucket or goal still holds, and whatever the entry took from one goes back in full, unless it is a closed bucket or an abandoned goal: then the money stays unallocated. A reversal can leave the account overdrawn or over-earmarked.",
  },
) {}
