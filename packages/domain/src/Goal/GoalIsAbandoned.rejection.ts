import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

export class GoalIsAbandoned extends Domain.Rejection(
  "GoalIsAbandoned",
  { goalId: GoalId },
  { description: "The goal is abandoned, which is final. Nothing can be recorded for it." },
) {}
