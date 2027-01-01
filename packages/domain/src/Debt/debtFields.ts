import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import { AccountIsClosed } from "../Account/AccountIsClosed.rejection.ts";
import { AccountNotFound } from "../Account/AccountNotFound.rejection.ts";
import { BalanceTooLarge } from "../Account/BalanceTooLarge.rejection.ts";
import { Covered } from "../Account/covered.ts";
import { DateBeforeOpening } from "../Account/DateBeforeOpening.rejection.ts";
import { OtherSide } from "../Account/otherSide.ts";
import { BalanceExceeded } from "../Account/RecordMoneyOut.command.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NoteTooLong } from "../NoteTooLong.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { recordedReply } from "../recorded.ts";
import { AccountAmountDiffers } from "./AccountAmountDiffers.rejection.ts";
import { AccountAmountMissing } from "./AccountAmountMissing.rejection.ts";
import { NoMoneyOut } from "./NoMoneyOut.rejection.ts";

/** Who owes whom. */
export const Direction = Schema.Literals(["owedByUser", "owedToUser"]).annotate({
  description:
    "owedToUser when the contact owes the user, who lent the money. owedByUser when the user owes the contact, and borrowed it.",
});

export const debtAmountInput = Schema.Finite.annotate({
  description:
    "A whole number of the smallest unit of the debt's currency, above zero: 150050 is PHP 1,500.50.",
});

/** The account that a debt's money goes through. */
export const ThroughAccount = Schema.Struct({
  accountId: AccountId,
  amount: Schema.optionalKey(Schema.Finite).annotate({
    description:
      "What left or arrived in the account, in its currency's smallest unit. Needed only when the account counts money differently from the debt, as with another currency.",
  }),
  ...purposeFields,
});

/** What starting and paying a debt both reply. */
export const debtMoneyReply = {
  ...recordedReply,
  covered: Schema.optionalKey(Covered).annotate({
    description: "When the money left an account and named a bucket or goal, where it came from.",
  }),
};

/** What an entry of a debt records of the account it went through. */
export const accountFields = {
  otherSide: Schema.optionalKey(OtherSide),
  /** The bucket or goal it was asked to take from, even when that held nothing there. */
  ...purposeFields,
};

/** What starting and paying a debt are both refused for. */
export const debtMoneyRejects = [
  InexactAmount,
  AmountNotPositive,
  InvalidDate,
  DateInFuture,
  NoteTooLong,
  AccountNotFound,
  AccountIsClosed,
  DateBeforeOpening,
  AccountAmountMissing,
  AccountAmountDiffers,
  BalanceExceeded,
  BalanceTooLarge,
  NotOnePurpose,
  NoMoneyOut,
  BucketIsClosed,
  GoalIsAbandoned,
] as const;
