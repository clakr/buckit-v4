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
import { GoalId } from "./Goal.id.ts";
import { GoalAbandonedInAccount } from "./GoalAbandonedInAccount.event.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";

export class GoalAbandoned extends Domain.Event("GoalAbandoned", {
  ownerId: UserId,
  userId: UserId,
  agentId: AgentId,
}) {}

export class GoalAccountsDiffer extends Domain.Rejection(
  "GoalAccountsDiffer",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "A goal is abandoned in every account it was ever used in, and those given are not exactly them. They are returned: send the request again with these.",
  },
) {}

export class GoalStillHolds extends Domain.Rejection(
  "GoalStillHolds",
  { accountIds: Schema.Array(AccountId) },
  {
    description:
      "The goal still holds money in these accounts, so abandoning it releases that money and needs today's date for it.",
  },
) {}

export class AbandonGoal extends Domain.Command(
  "AbandonGoal",
  {
    middleware: [Session, UserTimeZone],
    input: {
      goalId: GoalId,
      ownerId: UserId,
      currentName: Schema.String,
      accountIds: Schema.Array(AccountId),
      date: Schema.optionalKey(Schema.String).annotate({
        description:
          "Today's date for the user, as YYYY-MM-DD. Needed only when the goal still holds money.",
      }),
    },
    events: [EarmarkReleased, GoalAbandonedInAccount, GoalAbandoned, GoalNameFreed],
    rejects: [
      NotOwner,
      GoalNotFound,
      GoalAccountsDiffer,
      GoalIsAchieved,
      GoalIsAbandoned,
      NameChanged,
      GoalStillHolds,
      InvalidDate,
      DateInFuture,
      DatePassed,
      DateBeforeOpening,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Give up a goal that wasn't met. Ask the user first. What it still holds is released in every account, as one entry on each, and becomes unallocated there. Abandoning is final: when an entry is reversed later, money that would go back to the goal stays unallocated. The goal leaves the list, can still be read, and its name can be used again.",
  },
) {}
