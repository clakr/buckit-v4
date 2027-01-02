import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { GoalId } from "./Goal.id.ts";
import { GoalSummary, GoalSummaryState } from "./GoalSummary.view.ts";

export class OwnedGoals extends Domain.View("OwnedGoals", {
  from: [GoalSummary],
  key: UserId,
  keyOf: { GoalSummary: ({ state }) => state?.ownerId },
  state: Schema.Record(GoalId, GoalSummaryState),
  initial: {},
  evolve: {
    GoalSummary: (goals, _, { source, state }) =>
      state ? { ...goals, [source.id]: state } : goals,
  },
  version: 1,
}) {}
