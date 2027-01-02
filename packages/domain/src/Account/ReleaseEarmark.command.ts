import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { BucketIsClosed } from "../Bucket/BucketIsClosed.rejection.ts";
import { GoalIsAbandoned } from "../Goal/GoalIsAbandoned.rejection.ts";
import { NotOnePurpose } from "../NotOnePurpose.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { purposeFields } from "../Purpose.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { EarmarkReleased } from "./EarmarkReleased.event.ts";
import { recordMoneyInput, recordMoneyRejects } from "./recordMoney.ts";

/** Whose part of an earmark to take. */
export const setAsideBy = Schema.optionalKey(UserId).annotate({
  description:
    "On a shared account, whose part of the earmark to take, by their user ID. The user's own when left out. Only the account's owner can take someone else's.",
});

export class EarmarkExceeded extends Domain.Rejection(
  "EarmarkExceeded",
  { ...purposeFields, held: Amount, amount: Amount },
  {
    description:
      "The bucket or goal holds less than the amount in this account, or, on a shared one, less of it was set aside by this user. What can be taken is returned, in the currency's smallest unit.",
  },
) {}

export class ReleaseEarmark extends Domain.Command(
  "ReleaseEarmark",
  {
    middleware: [Session, UserTimeZone],
    input: { ...recordMoneyInput, ...purposeFields, setAsideBy },
    events: [EarmarkReleased],
    rejects: [
      ...recordMoneyRejects,
      NotOnePurpose,
      NotOwner,
      BucketIsClosed,
      GoalIsAbandoned,
      EarmarkExceeded,
    ],
  },
  {
    description:
      "Return money that a bucket or goal holds in an account to unallocated funds, in part or in full. On a shared account, that is what the user set aside there.",
  },
) {}
