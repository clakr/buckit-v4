import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

export class GoalNameClaimed extends Domain.Event("GoalNameClaimed", {
  goalId: GoalId,
}) {}
