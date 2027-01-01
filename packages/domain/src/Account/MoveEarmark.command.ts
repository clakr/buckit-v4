import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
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
import { EarmarkExceeded } from "./ReleaseEarmark.command.ts";

const BucketAfter = Schema.Struct({ bucketId: BucketId, heldAfter: earmarkedFields.heldAfter });

export class EarmarkMoved extends Domain.Event("EarmarkMoved", {
  amount: Amount,
  from: BucketAfter,
  to: BucketAfter,
  ...entryFields,
}) {}

export class SameBucket extends Domain.Rejection(
  "SameBucket",
  {},
  { description: "Moving an earmark needs two different buckets." },
) {}

export class MoveEarmark extends Domain.Command(
  "MoveEarmark",
  {
    middleware: [Session, UserTimeZone],
    input: { ...recordMoneyInput, fromBucketId: BucketId, toBucketId: BucketId },
    events: [EarmarkMoved, BucketUsedInAccount],
    rejects: [...recordMoneyRejects, BucketNotFound, BucketIsClosed, SameBucket, EarmarkExceeded],
    reply: recordedReply,
  },
  {
    description:
      "Change what earmarked money in an account is for, by moving it from one bucket to another. The money stays in the account, and unallocated funds stay the same.",
  },
) {}
