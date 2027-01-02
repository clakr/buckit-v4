import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "./DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNameFreed } from "./DistributionPlanNameFreed.event.ts";
import { DistributionPlanNotFound } from "./DistributionPlanNotFound.rejection.ts";

export class DistributionPlanClosed extends Domain.Event("DistributionPlanClosed", {
  ownerId: UserId,
  userId: UserId,
  agentId: AgentId,
}) {}

export class CloseDistributionPlan extends Domain.Command(
  "CloseDistributionPlan",
  {
    middleware: [Session],
    input: { planId: DistributionPlanId, ownerId: UserId, currentName: Schema.String },
    events: [DistributionPlanClosed, DistributionPlanNameFreed],
    rejects: [NotOwner, DistributionPlanNotFound, DistributionPlanIsClosed, NameChanged],
    reply: recordedReply,
  },
  {
    description:
      "Close a distribution plan that is no longer used. It is final, and changes nothing that was distributed with it. The plan leaves the list, and its name can be used again.",
  },
) {}
