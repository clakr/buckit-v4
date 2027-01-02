import * as Domain from "@alchemy.run/domain";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export class DistributionPlanNameClaimed extends Domain.Event("DistributionPlanNameClaimed", {
  planId: DistributionPlanId,
}) {}
