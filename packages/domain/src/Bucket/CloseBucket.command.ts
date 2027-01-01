import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import { DateBeforeOpening } from "../Account/DateBeforeOpening.rejection.ts";
import { EarmarkReleased } from "../Account/EarmarkReleased.event.ts";
import { AgentId } from "../Agent.id.ts";
import { DateInFuture } from "../DateInFuture.rejection.ts";
import { DatePassed } from "../DatePassed.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketClosedInAccount } from "./BucketClosedInAccount.event.ts";
import { BucketIsClosed } from "./BucketIsClosed.rejection.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";

export class BucketClosed extends Domain.Event("BucketClosed", {
  ownerId: UserId,
  userId: UserId,
  agentId: AgentId,
}) {}

export class BucketAccountsDiffer extends Domain.Rejection(
  "BucketAccountsDiffer",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "A bucket closes in every account it was ever used in, and those given are not exactly them. They are returned: send the request again with these.",
  },
) {}

export class BucketStillHolds extends Domain.Rejection(
  "BucketStillHolds",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "The bucket still holds money in these accounts, so closing it releases that money and needs today's date for it.",
  },
) {}

export class CloseBucket extends Domain.Command(
  "CloseBucket",
  {
    middleware: [Session, UserTimeZone],
    input: {
      bucketId: BucketId,
      ownerId: UserId,
      currentName: Schema.String,
      accountIds: Schema.Array(AccountId),
      date: Schema.optionalKey(Schema.String).annotate({
        description:
          "Today's date for the user, as YYYY-MM-DD. Needed only when the bucket still holds money.",
      }),
    },
    events: [EarmarkReleased, BucketClosedInAccount, BucketClosed, BucketNameFreed],
    rejects: [
      NotOwner,
      BucketNotFound,
      BucketAccountsDiffer,
      BucketIsClosed,
      NameChanged,
      BucketStillHolds,
      InvalidDate,
      DateInFuture,
      DatePassed,
      DateBeforeOpening,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Close a bucket that is no longer needed. What it still holds is released in every account, as one entry on each, and becomes unallocated there. Closing is final: when an entry is reversed later, money that would go back to the bucket stays unallocated. The bucket leaves the list, can still be read, and its name can be used again.",
  },
) {}
