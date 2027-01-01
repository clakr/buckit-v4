import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

export class GoalNameFreed extends Domain.Event("GoalNameFreed", {
  goalId: GoalId,
}) {}
