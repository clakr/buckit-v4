import * as Domain from "@alchemy.run/domain";
import { Amount } from "../Amount.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { Session } from "../Session.middleware.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { EarmarkReleased } from "./EarmarkReleased.event.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

export class EarmarkExceeded extends Domain.Rejection(
  "EarmarkExceeded",
  { ...purposeFields, held: Amount, amount: Amount },
  {
    description:
      "The bucket or goal holds less than the amount in this account. What it holds there is returned, in the currency's smallest unit.",
  },
) {}

export class ReleaseEarmark extends Domain.Command(
  "ReleaseEarmark",
  {
    middleware: [Session, UserTimeZone],
    input: { ...recordMoneyInput, ...purposeFields },
    events: [EarmarkReleased],
    rejects: [
      ...recordMoneyRejects,
      NotOnePurpose,
      BucketIsClosed,
      GoalIsAbandoned,
      EarmarkExceeded,
    ],
  },
  {
    description:
      "Return money that a bucket or goal holds in an account to unallocated funds, in part or in full.",
  },
) {}
