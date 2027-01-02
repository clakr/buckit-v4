import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingGoal } from "./NamedGoal.ts";

export class GoalNotFound extends Domain.Rejection(
  "GoalNotFound",
  { goal: Schema.String, similar: Schema.Array(MatchingGoal) },
  {
    description:
      "The user has no goal with this name or ID. Goals whose names contain it are listed.",
  },
) {}
