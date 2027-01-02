import * as Domain from "@alchemy.run/domain";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export class DistributionPlanNotFound extends Domain.Rejection(
  "DistributionPlanNotFound",
  { planId: DistributionPlanId },
  { description: "The user has no plan with this ID." },
) {}
