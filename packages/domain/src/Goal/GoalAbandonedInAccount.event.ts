import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

/** Tells an account that the goal is abandoned, so that no reversal there gives money back to it. */
export class GoalAbandonedInAccount extends Domain.Event("GoalAbandonedInAccount", {
  goalId: GoalId,
}) {}
