import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { NamedGoal } from "./NamedGoal.ts";

export class SeveralGoalsMatch extends Domain.Rejection(
  "SeveralGoalsMatch",
  { goal: Schema.String, matches: Schema.Array(NamedGoal) },
  { description: "Several of the user's goals match. They are listed, to pick one by its ID." },
) {}
