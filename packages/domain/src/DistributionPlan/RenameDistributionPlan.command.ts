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
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "./DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNameClaimed } from "./DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameFreed } from "./DistributionPlanNameFreed.event.ts";
import { DistributionPlanNameTaken } from "./DistributionPlanNameTaken.rejection.ts";
import { DistributionPlanNotFound } from "./DistributionPlanNotFound.rejection.ts";

export class DistributionPlanRenamed extends Domain.Event("DistributionPlanRenamed", {
  ownerId: UserId,
  name: Schema.String,
  userId: UserId,
  agentId: AgentId,
}) {}

export class RenameDistributionPlan extends Domain.Command(
  "RenameDistributionPlan",
  {
    middleware: [Session],
    input: {
      planId: DistributionPlanId,
      ownerId: UserId,
      currentName: Schema.String,
      name: Schema.String.annotate({ description: "The plan's new name." }),
    },
    events: [DistributionPlanRenamed, DistributionPlanNameFreed, DistributionPlanNameClaimed],
    rejects: [
      NotOwner,
      DistributionPlanNotFound,
      DistributionPlanIsClosed,
      BlankName,
      NameTooLong,
      NameChanged,
      DistributionPlanNameTaken,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Give a distribution plan another name. Its old name can then be used for another plan.",
  },
) {}
