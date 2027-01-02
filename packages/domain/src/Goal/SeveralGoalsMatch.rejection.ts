import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { MatchingGoal } from "./NamedGoal.ts";

export class SeveralGoalsMatch extends Domain.Rejection(
  "SeveralGoalsMatch",
  { goal: Schema.String, matches: Schema.Array(MatchingGoal) },
  {
    description:
      "Several of the user's goals match. They are listed, each with its owner when that is someone else, to pick one by its ID.",
  },
) {}
