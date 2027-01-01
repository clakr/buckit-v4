import { matchingName } from "../Name.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import type { OwnedGoal } from "./OwnedGoals.view.ts";
import { SeveralGoalsMatch } from "./SeveralGoalsMatch.rejection.ts";

type Owned = typeof OwnedGoal.Type;

const idAndName = ({ goalId, name }: Owned) => ({ goalId, name });

/** The one goal with this whole name or ID, or why there isn't one. */
export const findGoal = (
  goals: ReadonlyArray<Owned>,
  goal: string,
): Owned | GoalNotFound | SeveralGoalsMatch => {
  // An achieved goal frees its name too, so for finding one it counts as closed.
  const named = goals.map((one) => ({ ...one, closed: one.state !== "open" }));
  const { matches, similar } = matchingName(named, ({ goalId }) => goalId, goal);
  const [match, ...others] = matches;
  if (match === undefined) return new GoalNotFound({ goal, similar: similar.map(idAndName) });
  if (others.length > 0) return new SeveralGoalsMatch({ goal, matches: matches.map(idAndName) });
  const { closed: _, ...found } = match;
  return found;
};
