import * as Schema from "effect/Schema";
import { ownerField } from "../Sharing/shownPeople.ts";
import { GoalId } from "./Goal.id.ts";

export const NamedGoal = Schema.Struct({ goalId: GoalId, name: Schema.String });

/** A goal to pick from several. Two can have the same name when one is someone else's. */
export const MatchingGoal = Schema.Struct({ ...NamedGoal.fields, ...ownerField });
