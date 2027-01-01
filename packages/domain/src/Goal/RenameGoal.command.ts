import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { GoalNameTaken } from "./GoalNameTaken.rejection.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";

export class GoalRenamed extends Domain.Event("GoalRenamed", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class RenameGoal extends Domain.Command(
  "RenameGoal",
  {
    middleware: [Session],
    input: {
      goalId: GoalId,
      ownerId: UserId,
      currentName: Schema.String,
      name: Schema.String.annotate({ description: "The goal's new name." }),
    },
    events: [GoalRenamed, GoalNameFreed, GoalNameClaimed],
    rejects: [
      NotOwner,
      GoalNotFound,
      GoalIsAchieved,
      GoalIsAbandoned,
      BlankName,
      NameTooLong,
      NameChanged,
      GoalNameTaken,
    ],
    reply: recordedReply,
  },
  {
    description: "Give a goal another name. Its old name can then be used for another goal.",
  },
) {}
