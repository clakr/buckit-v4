import * as Domain from "@alchemy.run/domain";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export class DistributionPlanNameTaken extends Domain.Rejection(
  "DistributionPlanNameTaken",
  { planId: DistributionPlanId },
  {
    description:
      "Another of the user's open plans has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}
