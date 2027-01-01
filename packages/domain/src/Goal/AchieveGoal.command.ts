import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalIsAbandoned } from "./GoalIsAbandoned.rejection.ts";
import { GoalIsAchieved } from "./GoalIsAchieved.rejection.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";

export class GoalAchieved extends Domain.Event("GoalAchieved", {
  ownerId: UserId,
  userId: UserId,
  agentId: AgentId,
}) {}

export class AchieveGoal extends Domain.Command(
  "AchieveGoal",
  {
    middleware: [Session],
    input: { goalId: GoalId, ownerId: UserId, currentName: Schema.String },
    events: [GoalAchieved, GoalNameFreed],
    rejects: [NotOwner, GoalNotFound, GoalIsAchieved, GoalIsAbandoned, NameChanged],
    reply: recordedReply,
  },
  {
    description:
      "Declare a goal met. Only the user decides this, whatever its progress says: never do it without asking them. It is final. The goal takes no new earmarks and keeps its money, which can still be spent, released or moved. It leaves the list once it holds nothing, and its name can be used again at once.",
  },
) {}
