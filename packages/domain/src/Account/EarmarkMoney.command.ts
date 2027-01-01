import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { entryFields } from "../Entry.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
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
    middleware: [Session, UserTimeZone],
    input: { ...recordMoneyInput, bucketId: BucketId },
    events: [MoneyEarmarked, BucketUsedInAccount],
    rejects: [...recordMoneyRejects, BucketNotFound, BucketIsClosed, UnallocatedFundsExceeded],
    reply: recordedReply,
  },
  {
    description:
      "Set money in an account aside for a bucket, on top of what the bucket already holds there. The money stays in the account.",
  },
) {}
