import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { earmarkedFields } from "./earmarks.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class MoneyEarmarked extends Domain.Event("MoneyEarmarked", {
  bucketId: BucketId,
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
    middleware: [Session],
    input: { ...recordMoneyInput, bucketId: BucketId },
    events: [MoneyEarmarked],
    rejects: [...recordMoneyRejects, BucketNotFound, UnallocatedFundsExceeded],
    /** What was recorded, which shows a sender that it reused a request ID for something else. */
    reply: {
      bucketId: BucketId,
      amount: Amount,
      date: entryFields.date,
      note: entryFields.note,
    },
  },
  {
    description:
      "Set money in an account aside for a bucket, on top of what the bucket already holds there. The money stays in the account.",
  },
) {}
