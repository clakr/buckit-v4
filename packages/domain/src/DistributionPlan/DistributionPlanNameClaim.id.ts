import * as Schema from "effect/Schema";
import { nameKey } from "../Name.ts";
import type { UserId } from "../User.id.ts";

export const DistributionPlanNameClaimId = Schema.String.pipe(
  Schema.brand("DistributionPlanNameClaimId"),
);
export type DistributionPlanNameClaimId = typeof DistributionPlanNameClaimId.Type;

export const planNameClaimId = (ownerId: UserId, name: string): DistributionPlanNameClaimId =>
  DistributionPlanNameClaimId.make(JSON.stringify([ownerId, nameKey(name)]));
