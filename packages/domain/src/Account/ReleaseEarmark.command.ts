import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { entryFields } from "../Entry.ts";
import { Session } from "../Session.middleware.ts";
import { earmarkedFields } from "./earmarks.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class EarmarkReleased extends Domain.Event("EarmarkReleased", {
  bucketId: BucketId,
  amount: Amount,
  ...earmarkedFields,
  ...entryFields,
}) {}

export class EarmarkExceeded extends Domain.Rejection(
  "EarmarkExceeded",
  { bucketId: BucketId, held: Amount, amount: Amount },
  {
    description:
      "The bucket holds less than the amount in this account. What it holds there is returned, in the currency's smallest unit.",
  },
) {}

export class ReleaseEarmark extends Domain.Command(
  "ReleaseEarmark",
  {
    middleware: [Session],
    input: { ...recordMoneyInput, bucketId: BucketId },
    events: [EarmarkReleased],
    rejects: [...recordMoneyRejects, EarmarkExceeded],
  },
  {
    description:
      "Return money that a bucket holds in an account to unallocated funds, in part or in full.",
  },
) {}
