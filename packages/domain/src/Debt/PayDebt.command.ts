import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { MoneyOutRecorded } from "../Account/RecordMoneyOut.command.ts";
import { Amount } from "../Amount.ts";
import { entryFields, entryInput } from "../Entry.ts";
import { PurposeAccess } from "../PurposeAccess.middleware.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { DateBeforeDebt } from "./DateBeforeDebt.rejection.ts";
import { DebtId } from "./Debt.id.ts";
import {
  accountFields,
  debtAmountInput,
  debtMoneyRejects,
  debtMoneyReply,
  ThroughAccount,
} from "./debtFields.ts";
import { DebtIsSettled } from "./DebtIsSettled.rejection.ts";
import { DebtNotFound } from "./DebtNotFound.rejection.ts";

export class DebtPaid extends Domain.Event("DebtPaid", {
  /** For the reply, which sees only events. */
  debtId: DebtId,
  ownerId: UserId,
  amount: Amount,
  outstandingAfter: Amount,
  ...accountFields,
  ...entryFields,
}) {}

export class OutstandingExceeded extends Domain.Rejection(
  "OutstandingExceeded",
  { outstanding: Amount, amount: Amount },
  {
    description:
      "The payment is more than what is outstanding, which is returned in the debt's smallest unit. Ask the user what the rest is for.",
  },
) {}

export class PayDebt extends Domain.Command(
  "PayDebt",
  {
    middleware: [Session, UserTimeZone, PurposeAccess],
    input: {
      debtId: DebtId,
      amount: debtAmountInput,
      account: Schema.optionalKey(ThroughAccount).annotate({
        description:
          "The account the payment left, when the user pays back what they owe, or arrived in, when the contact does. Left out for a payment outside any account, such as a dinner instead of money.",
      }),
      ...entryInput,
    },
    events: [DebtPaid, MoneyInRecorded, MoneyOutRecorded],
    rejects: [
      DebtNotFound,
      DebtIsSettled,
      OutstandingExceeded,
      DateBeforeDebt,
      ...debtMoneyRejects,
    ],
    reply: debtMoneyReply,
  },
  {
    description:
      "Record a payment on a debt, in full or in part, by whoever owes it. Through an account, what the user pays back is money out of it, which can name a bucket or goal, and what a contact pays back is money in to it. A debt with nothing outstanding is settled. A payment that exceeds unallocated funds is still recorded, and leaves the account over-earmarked: ask the user which earmarks to release.",
  },
) {}
