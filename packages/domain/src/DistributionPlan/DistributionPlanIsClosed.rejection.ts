import * as Domain from "@alchemy.run/domain";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export class DistributionPlanIsClosed extends Domain.Rejection(
  "DistributionPlanIsClosed",
  { planId: DistributionPlanId },
  {
    description:
      "The plan is closed, which is final. It can no longer be used, changed or renamed.",
  },
) {}
