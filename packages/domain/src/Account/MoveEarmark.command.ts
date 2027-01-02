import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketId } from "../Bucket/Bucket.id.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { BucketNotFound } from "../Bucket/BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "../Bucket/BucketUsedInAccount.event.ts";
import { entryFields } from "../Entry.ts";
import { GoalId } from "../Goal/Goal.id.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "../Goal/GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "../Goal/GoalNotFound.rejection.ts";
import { GoalUsedInAccount } from "../Goal/GoalUsedInAccount.event.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { earmarkedFields } from "./earmarks.ts";
import { partsField } from "./parts.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";
import { EarmarkExceeded, setAsideBy } from "./ReleaseEarmark.command.ts";

const PurposeAfter = Schema.Struct({ ...purposeFields, heldAfter: earmarkedFields.heldAfter });

export class EarmarkMoved extends Domain.Event("EarmarkMoved", {
  amount: Amount,
  from: Schema.Struct({ ...PurposeAfter.fields, ...partsField }),
  to: PurposeAfter,
  ...entryFields,
}) {}

export class SamePurpose extends Domain.Rejection(
  "SamePurpose",
  {},
  { description: "Moving an earmark needs two different buckets or goals." },
) {}

export class MoveEarmark extends Domain.Command(
  "MoveEarmark",
  {
    middleware: [Session, UserTimeZone],
    input: {
      ...recordMoneyInput,
      fromBucketId: Schema.optionalKey(BucketId),
      fromGoalId: Schema.optionalKey(GoalId),
      toBucketId: Schema.optionalKey(BucketId),
      toGoalId: Schema.optionalKey(GoalId),
      setAsideBy,
    },
    events: [EarmarkMoved, BucketUsedInAccount, GoalUsedInAccount],
    rejects: [
      ...recordMoneyRejects,
      NotOnePurpose,
      NotOwner,
      BucketNotFound,
      BucketIsClosed,
      GoalNotFound,
      GoalIsAchieved,
      GoalIsAbandoned,
      SamePurpose,
      EarmarkExceeded,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Change what earmarked money in an account is for, by moving it from one bucket or goal to another. The money stays in the account, and unallocated funds stay the same. What was moved is then set aside by the user.",
  },
) {}
