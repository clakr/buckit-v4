import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { DistributionPlanId } from "./DistributionPlan.id.ts";
import { DistributionPlanNameClaimId } from "./DistributionPlanNameClaim.id.ts";
import { DistributionPlanNameClaimed } from "./DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameFreed } from "./DistributionPlanNameFreed.event.ts";

export class DistributionPlanNameClaim extends Domain.Aggregate("DistributionPlanNameClaim", {
  id: DistributionPlanNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { planId: DistributionPlanId }),
  ]),
  initial: { _tag: "Free" },
  events: [DistributionPlanNameClaimed, DistributionPlanNameFreed],
  evolve: {
    DistributionPlanNameClaimed: (_, e) => ({ _tag: "Claimed" as const, planId: e.planId }),
    DistributionPlanNameFreed: () => ({ _tag: "Free" as const }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherDistributionPlan: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.planId === before.planId,
  },
}) {}
