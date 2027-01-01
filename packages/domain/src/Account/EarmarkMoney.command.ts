import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { entryFields } from "../Entry.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../Goal/GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "../Goal/GoalNotFound.rejection.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { earmarkedFields } from "./earmarks.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyEarmarked extends Domain.Event("MoneyEarmarked", {
  ...purposeFields,
  amount: Amount,
  ...earmarkedFields,
  ...entryFields,
}) {}

export class UnallocatedFundsExceeded extends Domain.Rejection(
  "UnallocatedFundsExceeded",
  { unallocated: Amount, amount: Amount },
  {
    description:
      "The account has less unallocated funds than the amount. They are returned, in the currency's smallest unit. Below zero, the account is overdrawn or over-earmarked, and takes no new earmarks until that is fixed.",
  },
) {}

export class EarmarkMoney extends Domain.Command(
  "EarmarkMoney",
  {
    middleware: [Session, UserTimeZone],
    input: { ...recordMoneyInput, ...purposeFields },
    events: [MoneyEarmarked, BucketUsedInAccount, GoalUsedInAccount],
    rejects: [
      ...recordMoneyRejects,
      NotOnePurpose,
      BucketNotFound,
      BucketIsClosed,
      GoalNotFound,
      GoalIsAchieved,
      GoalIsAbandoned,
      UnallocatedFundsExceeded,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Set money in an account aside for a bucket or a goal, on top of what that already holds there. A goal takes money in any currency. The money stays in the account.",
  },
) {}
