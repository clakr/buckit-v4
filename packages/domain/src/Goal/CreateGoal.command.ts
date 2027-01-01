import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { AmountNotPositive } from "../AmountNotPositive.rejection.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { InexactAmount } from "../InexactAmount.rejection.ts";
import { InvalidDate } from "../InvalidDate.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { UserTimeZone } from "../UserTimeZone.middleware.ts";
import { DeadlinePassed } from "./DeadlinePassed.rejection.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameTaken } from "./GoalNameTaken.rejection.ts";
import { deadlineInput, Target, targetInput } from "./target.ts";

export class GoalCreated extends Domain.Event("GoalCreated", {
  ownerId: UserId,
  name: Schema.String,
  target: Target,
  deadline: CalendarDate,
  userId: UserId,
  agentId: AgentId,
}) {}

export class InvalidGoalId extends Domain.Rejection(
  "InvalidGoalId",
  { goalId: GoalId },
  { description: "A goal ID must be a UUID, in lowercase." },
) {}

export class GoalAlreadyExists extends Domain.Rejection(
  "GoalAlreadyExists",
  { goalId: GoalId },
  { description: "A goal with this ID already exists." },
) {}

export class CreateGoal extends Domain.Command(
  "CreateGoal",
  {
    middleware: [Session, UserTimeZone],
    input: {
      goalId: GoalId.annotate({
        description: "A new lowercase UUID for the goal. Send the same one again when retrying.",
      }),
      ownerId: UserId.annotate({ description: "The ID of the user creating the goal." }),
      name: Schema.String,
      target: targetInput,
      deadline: deadlineInput,
    },
    events: [GoalCreated, GoalNameClaimed],
    rejects: [
      NotOwner,
      InvalidGoalId,
      GoalAlreadyExists,
      BlankName,
      NameTooLong,
      GoalNameTaken,
      UnknownCurrency,
      InexactAmount,
      AmountNotPositive,
      InvalidDate,
      DeadlinePassed,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Create a goal: a purpose to set money aside for, with a target amount and a deadline. For something without either, create a bucket.",
  },
) {}
