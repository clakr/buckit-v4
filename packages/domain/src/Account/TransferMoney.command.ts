import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { Currency } from "../Currency.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { GoalNotFound } from "../Goal/GoalNotFound.rejection.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { AccountId } from "./Account.id.ts";
import { BalanceTooLarge } from "./BalanceTooLarge.rejection.ts";
import { EarmarkOutcome } from "./earmarks.ts";
import { OtherSide } from "./otherSide.ts";
import { recordMoneyRejects } from "./recordMoney.ts";
import { BalanceExceeded } from "./RecordMoneyOut.command.ts";
import { EarmarkExceeded } from "./ReleaseEarmark.command.ts";

const transferFields = {
  amount: Amount,
  balanceAfter: Amount,
  otherSide: OtherSide,
  /** What it did to the bucket or goal it names. */
  earmark: Schema.optionalKey(EarmarkOutcome),
  ...entryFields,
};

export class TransferSent extends Domain.Event("TransferSent", transferFields) {}

export class TransferReceived extends Domain.Event("TransferReceived", transferFields) {}

export class SameAccount extends Domain.Rejection(
  "SameAccount",
  {},
  { description: "A transfer needs two different accounts." },
) {}

export class ArrivedAmountMissing extends Domain.Rejection(
  "ArrivedAmountMissing",
  { fromCurrency: Currency, toCurrency: Currency },
  {
    description:
      "The accounts have different currencies, or count one currency in different smallest units, so the amount that arrived is needed too. Ask the user for it: buckit never works it out from a rate.",
  },
) {}

export class ArrivedAmountDiffers extends Domain.Rejection(
  "ArrivedAmountDiffers",
  { amount: Amount, amountArrived: Amount },
  {
    description:
      "Within one currency, what arrives is what left. Record a fee as separate money out.",
  },
) {}

export class TransferMoney extends Domain.Command(
  "TransferMoney",
  {
    middleware: [Session, UserTimeZone],
    input: {
      fromAccountId: AccountId,
      toAccountId: AccountId,
      amount: Schema.Finite.annotate({
        description:
          "What left the first account, as a whole number of its currency's smallest unit, above zero: 150050 is PHP 1,500.50.",
      }),
      amountArrived: Schema.optionalKey(Schema.Finite).annotate({
        description:
          "What arrived in the second account, in its currency's smallest unit. Needed only when the accounts have different currencies.",
      }),
      ...purposeFields,
      ...entryInput,
    },
    events: [TransferSent, TransferReceived, BucketUsedInAccount, GoalUsedInAccount],
    rejects: [
      ...recordMoneyRejects,
      SameAccount,
      ArrivedAmountMissing,
      ArrivedAmountDiffers,
      BalanceExceeded,
      NotOnePurpose,
      BucketNotFound,
      BucketIsClosed,
      GoalNotFound,
      GoalIsAbandoned,
      EarmarkExceeded,
      BalanceTooLarge,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Move money from one of the user's accounts to another. It is neither money in nor money out. It can name a bucket or goal whose earmark moves with the money, and is refused when that holds less than the amount in the first account. Without one, every earmark stays behind, so a transfer that exceeds unallocated funds is still recorded, and leaves the first account over-earmarked: ask the user which earmarks to release. A fee is a separate money out.",
  },
) {}
