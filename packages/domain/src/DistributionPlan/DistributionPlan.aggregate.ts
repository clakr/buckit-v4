import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { linesFields } from "../Distribution/lines.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";
import { DistributionPlanChanged } from "./ChangeDistributionPlan.command.ts";
import { DistributionPlanClosed } from "./CloseDistributionPlan.command.ts";
import { DistributionPlanCreated } from "./CreateDistributionPlan.command.ts";
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanIsClosed } from "./DistributionPlanIsClosed.rejection.ts";
import { DistributionPlanNotFound } from "./DistributionPlanNotFound.rejection.ts";
import { DistributionPlanRenamed } from "./RenameDistributionPlan.command.ts";

const DistributionPlanState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Open", {
    ownerId: UserId,
    name: Schema.String,
    ...unitFields,
    ...linesFields,
  }),
  Schema.TaggedStruct("Closed", { ownerId: UserId }),
]);

/** The user's own open plan, or why they have none here. */
export const ownPlan = (
  plan: typeof DistributionPlanState.Type,
  planId: DistributionPlanId,
  userId: UserId,
) => {
  if (plan._tag === "Uncreated" || plan.ownerId !== userId) {
    return new DistributionPlanNotFound({ planId });
  }
  return plan._tag === "Closed" ? new DistributionPlanIsClosed({ planId }) : plan;
};

export class DistributionPlan extends Domain.Aggregate("DistributionPlan", {
  id: DistributionPlanId,
  state: DistributionPlanState,
  initial: { _tag: "Uncreated" },
  events: [
    DistributionPlanCreated,
    DistributionPlanRenamed,
    DistributionPlanChanged,
    DistributionPlanClosed,
  ],
  evolve: {
    DistributionPlanCreated: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      currency: e.currency,
      decimals: e.decimals,
      earmarks: e.earmarks,
      debts: e.debts,
    }),
    DistributionPlanRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    DistributionPlanChanged: (s, e) =>
      s._tag === "Open" ? { ...s, earmarks: e.earmarks, debts: e.debts } : s,
    DistributionPlanClosed: (s) =>
      s._tag === "Open" ? { _tag: "Closed" as const, ownerId: s.ownerId } : s,
  },
  transitions: {
    AClosedPlanStaysClosed: ({ before, after }) =>
      before._tag !== "Closed" || after._tag === "Closed",
    APlanKeepsItsOwner: ({ before, after }) =>
      before._tag === "Uncreated" ||
      (after._tag !== "Uncreated" && after.ownerId === before.ownerId),
  },
}) {}
