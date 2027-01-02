import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { BalanceTooLarge } from "../Account/BalanceTooLarge.rejection.ts";
import { UnallocatedFundsExceeded } from "../Account/EarmarkMoney.command.ts";
import { recordMoneyInput, recordMoneyRejects } from "../Account/recordMoney.ts";
import { MoneyInRecorded } from "../Account/RecordMoneyIn.command.ts";
import { Amount } from "../Amount.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { DateBeforeDebt } from "../Debt/DateBeforeDebt.rejection.ts";
import { DebtIsSettled } from "../Debt/DebtIsSettled.rejection.ts";
import { DebtPaid, OutstandingExceeded } from "../Debt/PayDebt.command.ts";
import { DistributionPlanId } from "../DistributionPlan/DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "../DistributionPlan/DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNotFound } from "../DistributionPlan/DistributionPlanNotFound.rejection.ts";
import { entryFields } from "../Entry.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { lineRejects } from "./lineRejects.ts";
import { DistributedEarmark, DistributedPayment, linesFields } from "./lines.ts";
import { LinesExceedAmount } from "./LinesExceedAmount.rejection.ts";
import { PlanCurrencyDiffers } from "./PlanCurrencyDiffers.rejection.ts";
import { PlanLinesDiffer } from "./PlanLinesDiffer.rejection.ts";

export class MoneyDistributed extends Domain.Event("MoneyDistributed", {
  /** The full amount, whatever the lines took of it. */
  amount: Amount,
  planId: Schema.optionalKey(DistributionPlanId),
  earmarks: Schema.Array(DistributedEarmark),
  debts: Schema.Array(DistributedPayment),
  balanceAfter: Amount,
  earmarkedAfter: Amount,
  ...entryFields,
}) {}

export class DistributeMoney extends Domain.Command(
  "DistributeMoney",
  {
    middleware: [Session, UserTimeZone],
    input: {
      accountId: recordMoneyInput.accountId,
      amount: recordMoneyInput.amount,
      recordMoneyIn: Schema.Boolean.annotate({
        description:
          "True when the amount has just arrived and isn't recorded yet, such as a new salary: it is then also recorded as money in. False when the account already holds it.",
      }),
      planId: Schema.optionalKey(DistributionPlanId),
      ...linesFields,
      date: recordMoneyInput.date,
      note: recordMoneyInput.note,
    },
    events: [MoneyInRecorded, MoneyDistributed, DebtPaid, BucketUsedInAccount, GoalUsedInAccount],
    rejects: [
      ...recordMoneyRejects,
      BalanceTooLarge,
      DistributionPlanNotFound,
      DistributionPlanIsClosed,
      PlanCurrencyDiffers,
      PlanLinesDiffer,
      ...lineRejects,
      DebtIsSettled,
      DateBeforeDebt,
      OutstandingExceeded,
      LinesExceedAmount,
      UnallocatedFundsExceeded,
    ],
    reply: {
      ...recordedReply,
      // Always there for this command. It is optional because a reused request ID can be answered
      // with another command's reply.
      distributed: Schema.optionalKey(
        Schema.Struct({
          earmarks: Schema.Array(DistributedEarmark),
          debts: Schema.Array(DistributedPayment),
          remainder: Amount.annotate({
            description: "What no line took of the amount. It stays unallocated.",
          }),
        }),
      ),
    },
  },
  {
    description:
      "Split an amount in one account across buckets, goals and debts in one call, such as a salary: by a saved distribution plan, or by lines given just for this once. Everything is recorded or nothing is. Bucket and goal lines set money aside, debt lines are real payments, and what no line takes stays unallocated. A plan pays no more on a debt than is outstanding, and nothing once it is settled: tell the user when that happens.",
  },
) {}
