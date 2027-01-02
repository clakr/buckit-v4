import * as Domain from "@alchemy.run/domain";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export class DistributionPlanNameFreed extends Domain.Event("DistributionPlanNameFreed", {
  planId: DistributionPlanId,
}) {}
