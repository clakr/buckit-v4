import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { AgentId } from "../Agent.id.ts";
import { BlankName } from "../BlankName.rejection.ts";
import { DebtIsSettled } from "../Debt/DebtIsSettled.rejection.ts";
import { lineRejects } from "../Distribution/lineRejects.ts";
import { linesFields } from "../Distribution/lines.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { unitFields } from "../perCurrency.ts";
import { recordedReply } from "../recorded.ts";
import { Session } from "../Session.middleware.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { UserId } from "../User.id.ts";
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanNameClaimed } from "./DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameTaken } from "./DistributionPlanNameTaken.rejection.ts";

export class DistributionPlanCreated extends Domain.Event("DistributionPlanCreated", {
  /** For the reply, which sees only events. */
  planId: DistributionPlanId,
  ownerId: UserId,
  name: Schema.String,
  ...unitFields,
  ...linesFields,
  userId: UserId,
  agentId: AgentId,
}) {}

export class InvalidDistributionPlanId extends Domain.Rejection(
  "InvalidDistributionPlanId",
  { planId: DistributionPlanId },
  { description: "A plan ID must be a UUID, in lowercase." },
) {}

export class DistributionPlanAlreadyExists extends Domain.Rejection(
  "DistributionPlanAlreadyExists",
  { planId: DistributionPlanId },
  { description: "A plan with this ID already exists." },
) {}

export class CreateDistributionPlan extends Domain.Command(
  "CreateDistributionPlan",
  {
    middleware: [Session],
    input: {
      planId: DistributionPlanId.annotate({
        description: "A new lowercase UUID for the plan. Send the same one again when retrying.",
      }),
      ownerId: UserId.annotate({ description: "The ID of the user creating the plan." }),
      name: Schema.String,
      currency: Schema.String.annotate({
        description:
          "An ISO 4217 code, such as PHP. The plan applies only to money in this currency, and it can't be changed later.",
      }),
      ...linesFields,
    },
    events: [DistributionPlanCreated, DistributionPlanNameClaimed],
    rejects: [
      NotOwner,
      InvalidDistributionPlanId,
      DistributionPlanAlreadyExists,
      BlankName,
      NameTooLong,
      DistributionPlanNameTaken,
      UnknownCurrency,
      ...lineRejects,
      DebtIsSettled,
    ],
    reply: recordedReply,
  },
  {
    description:
      "Save a distribution plan: how the user usually splits money, such as a salary, across buckets, goals and debts. A line takes a fixed amount or a percentage of the full amount, and what no line takes stays unallocated. Saving it moves no money: distribute_money applies it.",
  },
) {}
