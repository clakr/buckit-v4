import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountIsClosed } from "../Account/AccountIsClosed.rejection.ts";
import { BalanceTooLarge } from "../Account/BalanceTooLarge.rejection.ts";
import { DebtSide } from "../Account/debtSide.ts";
import { EarmarkChange, earmarkedFields, notTakenBack } from "../Account/earmarks.ts";
import { EntryId } from "../Account/Entry.id.ts";
import { NotMakerOrOwner } from "../Account/NotMakerOrOwner.rejection.ts";
import { EntryAlreadyReversed, EntryNotFound } from "../Account/ReverseEntry.command.ts";
import { Amount } from "../Amount.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import { DebtEntryReversed } from "../Debt/ReverseDebtEntry.command.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";

/** What the reversal of a distribution took back from a bucket or goal. */
export const ReversedEarmark = Schema.Struct({
  ...EarmarkChange.fields,
  heldAfter: earmarkedFields.heldAfter,
  notTakenBack,
});

export class DistributionReversed extends Domain.Event("DistributionReversed", {
  reverses: EntryId,
  /** What it did to the balance: what the debts give back. */
  change: Amount,
  balanceAfter: Amount,
  earmarks: Schema.Array(ReversedEarmark),
  earmarkedAfter: Amount,
  debts: Schema.Array(DebtSide),
  ...entryFields,
}) {}

export class EntryNotDistribution extends Domain.Rejection(
  "EntryNotDistribution",
  { entryId: EntryId },
  {
    description:
      "The entry is not a distribution. Another entry of an account is reversed with reverse_entry. The reversal of a distribution is final: to have it back, distribute the money again.",
  },
) {}

export class DistributionDebtsDiffer extends Domain.Rejection(
  "DistributionDebtsDiffer",
  { debtIds: Schema.Array(DebtId) },
  {
    description:
      "A distribution is reversed together with its payments on debts, and those given are not exactly them. They are returned: send the request again with these.",
  },
) {}

export class ReverseDistribution extends Domain.Command(
  "ReverseDistribution",
  {
    middleware: [Session],
    input: {
      entryId: EntryId.annotate({
        description:
          "The ID of the distribution's entry on its account, as list_entries and read_activity_log show it.",
      }),
      debtIds: Schema.Array(DebtId),
      note: entryInput.note,
    },
    events: [DistributionReversed, DebtEntryReversed],
    rejects: [
      EntryNotFound,
      EntryNotDistribution,
      AccountIsClosed,
      NotMakerOrOwner,
      EntryAlreadyReversed,
      DistributionDebtsDiffer,
      NoteTooLong,
      BalanceTooLarge,
    ],
    reply: {
      ...recordedReply,
      // Optional for the same reason as in DistributeMoney.
      earmarks: Schema.optionalKey(Schema.Array(ReversedEarmark)),
    },
  },
  {
    description:
      "Cancel a wrong distribution as a whole, with a new entry of the same date: what it set aside is released, as far as the buckets and goals still hold it, and its payments on debts are cancelled. Money in that was recorded with it stays, and is unallocated again: when that was wrong too, reverse its own entry with reverse_entry. Final: to have the distribution back, make it again.",
  },
) {}
