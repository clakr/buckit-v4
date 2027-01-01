import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

export class GoalIsAchieved extends Domain.Rejection(
  "GoalIsAchieved",
  { goalId: GoalId },
  {
    description:
      "The goal is achieved, which is final. It takes no new earmarks and can't be changed, renamed or abandoned. What it still holds can be spent, released or moved.",
  },
) {}
