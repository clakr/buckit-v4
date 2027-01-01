import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { CalendarDate } from "../CalendarDate.ts";
import { byName } from "../Name.ts";
import { UserId } from "../User.id.ts";
import { Goal } from "./Goal.aggregate.ts";
import { GoalId } from "./Goal.id.ts";
import { Target } from "./target.ts";

export const OwnedGoal = Schema.Struct({
  goalId: GoalId,
  ownerId: UserId,
  name: Schema.String,
  target: Target,
  deadline: CalendarDate,
  state: Schema.Literals(["open", "achieved", "abandoned"]),
});

type Owned = Readonly<Record<GoalId, typeof OwnedGoal.Type>>;

const withChange = (
  goals: Owned,
  goalId: GoalId,
  change: Partial<Omit<typeof OwnedGoal.Type, "goalId" | "ownerId">>,
): Owned => {
  const goal = goals[goalId];
  return goal === undefined ? goals : { ...goals, [goalId]: { ...goal, ...change } };
};

export class OwnedGoals extends Domain.View("OwnedGoals", {
  from: [Goal],
  key: UserId,
  keyOf: {
    GoalCreated: ({ event }) => event.ownerId,
    GoalRenamed: ({ event }) => event.ownerId,
    GoalChanged: ({ event }) => event.ownerId,
    GoalAchieved: ({ event }) => event.ownerId,
    GoalAbandoned: ({ event }) => event.ownerId,
  },
  state: Schema.Record(GoalId, OwnedGoal),
  initial: {},
  evolve: {
    GoalCreated: (goals, e, { source }) => ({
      ...goals,
      [source.id]: {
        goalId: source.id,
        ownerId: e.ownerId,
        name: e.name,
        target: e.target,
        deadline: e.deadline,
        state: "open" as const,
      },
    }),
    GoalRenamed: (goals, e, { source }) => withChange(goals, source.id, { name: e.name }),
    GoalChanged: (goals, e, { source }) =>
      withChange(goals, source.id, { target: e.target, deadline: e.deadline }),
    GoalAchieved: (goals, _, { source }) => withChange(goals, source.id, { state: "achieved" }),
    GoalAbandoned: (goals, _, { source }) => withChange(goals, source.id, { state: "abandoned" }),
  },
}) {}

export const sortedGoals = (
  owned: Option.Option<Readonly<Record<string, typeof OwnedGoal.Type>>>,
) => Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
