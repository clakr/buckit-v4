import { matchingName } from "../Name.ts";
import type { Person } from "../People.ts";
import { ownerOf } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
import { GoalNotFound } from "./GoalNotFound.rejection.ts";
import type { GoalSummaryState } from "./GoalSummary.view.ts";
import { SeveralGoalsMatch } from "./SeveralGoalsMatch.rejection.ts";

type Summary = typeof GoalSummaryState.Type;

/** The one goal with this whole name or ID, or why there isn't one. */
export const findGoal = (
  goals: ReadonlyArray<Summary>,
  goal: string,
  userId: UserId,
  people: ReadonlyArray<typeof Person.Type>,
): Summary | GoalNotFound | SeveralGoalsMatch => {
  const idAndName = (one: Summary) => ({
    goalId: one.goalId,
    name: one.name,
    ...ownerOf(one, userId, people),
  });
  // An achieved goal frees its name too, so for finding one it counts as closed.
  const named = goals.map((one) => ({ ...one, closed: one.state !== "open" }));
  const { matches, similar } = matchingName(named, ({ goalId }) => goalId, goal);
  const [match, ...others] = matches;
  if (match === undefined) return new GoalNotFound({ goal, similar: similar.map(idAndName) });
  if (others.length > 0) return new SeveralGoalsMatch({ goal, matches: matches.map(idAndName) });
  const { closed: _, ...found } = match;
  return found;
};
