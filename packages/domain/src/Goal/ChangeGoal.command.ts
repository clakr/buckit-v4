import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { DeadlinePassed } from "./DeadlinePassed.rejection.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import { deadlineInput, Target, targetInput } from "./target.ts";

/** The goal's target and deadline after the change, also the one that stayed the same. */
export class GoalChanged extends Domain.Event("GoalChanged", {
  ownerId: UserId,
  target: Target,
  deadline: CalendarDate,
  userId: UserId,
  agentId: AgentId,
}) {}

export class ChangeGoal extends Domain.Command(
  "ChangeGoal",
  {
    middleware: [Session, UserTimeZone],
    input: {
      goalId: GoalId,
      target: Schema.optionalKey(targetInput),
      deadline: Schema.optionalKey(deadlineInput),
    },
    events: [GoalChanged],
    rejects: [
      GoalNotFound,
      NotOwner,
      GoalIsAchieved,
      GoalIsAbandoned,
      UnknownCurrency,
      InexactAmount,
      AmountNotPositive,
      InvalidDate,
      DeadlinePassed,
    ],
  },
  {
    description:
      "Give an open goal another target, another deadline, or both. What is left out stays as it is. Setting what is already set records nothing.",
  },
) {}
