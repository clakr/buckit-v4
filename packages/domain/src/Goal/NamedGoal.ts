import * as Schema from "effect/Schema";
import { GoalId } from "./Goal.id.ts";

export const NamedGoal = Schema.Struct({ goalId: GoalId, name: Schema.String });
