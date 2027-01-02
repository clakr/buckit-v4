import * as Domain from "@alchemy.run/domain";
import { AgentId } from "../Agent.id.ts";
import { DebtIsSettled } from "../Debt/DebtIsSettled.rejection.ts";
import { lineRejects } from "../Distribution/lineRejects.ts";
import { linesFields } from "../Distribution/lines.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UserId } from "../User.id.ts";
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "./DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNotFound } from "./DistributionPlanNotFound.rejection.ts";

export class DistributionPlanChanged extends Domain.Event("DistributionPlanChanged", {
  /** For the reply, which sees only events. */
  planId: DistributionPlanId,
  ownerId: UserId,
  ...linesFields,
  userId: UserId,
  agentId: AgentId,
}) {}

export class ChangeDistributionPlan extends Domain.Command(
  "ChangeDistributionPlan",
  {
    middleware: [Session],
    input: { planId: DistributionPlanId, ...linesFields },
    events: [DistributionPlanChanged],
    rejects: [DistributionPlanNotFound, DistributionPlanIsClosed, ...lineRejects, DebtIsSettled],
    reply: recordedReply,
  },
  {
    description:
      "Replace all the lines of a distribution plan: give every line it should have from now on, also those that stay the same. Money that was already distributed stays as it is.",
  },
) {}
