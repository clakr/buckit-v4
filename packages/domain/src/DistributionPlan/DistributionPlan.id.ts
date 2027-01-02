import * as Schema from "effect/Schema";

export const DistributionPlanId = Schema.String.pipe(Schema.brand("DistributionPlanId"));
export type DistributionPlanId = typeof DistributionPlanId.Type;
