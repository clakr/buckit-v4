import * as Domain from "@alchemy.run/domain";
import { GoalId } from "./Goal.id.ts";

export class GoalNameTaken extends Domain.Rejection(
  "GoalNameTaken",
  { goalId: GoalId },
  {
    description:
      "Another of the user's open goals has this name, ignoring case and spacing. Its ID is returned.",
  },
) {}
