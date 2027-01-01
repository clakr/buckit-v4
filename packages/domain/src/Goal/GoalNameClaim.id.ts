import * as Schema from "effect/Schema";
import { nameKey } from "../Name.ts";
import type { UserId } from "../User.id.ts";

export const GoalNameClaimId = Schema.String.pipe(Schema.brand("GoalNameClaimId"));
export type GoalNameClaimId = typeof GoalNameClaimId.Type;

export const goalNameClaimId = (ownerId: UserId, name: string): GoalNameClaimId =>
  GoalNameClaimId.make(JSON.stringify([ownerId, nameKey(name)]));
