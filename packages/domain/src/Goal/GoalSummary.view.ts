import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UsedIn, withAccount } from "../Account/usedAccounts.ts";
import { CalendarDate } from "../CalendarDate.ts";
import { notShared, sharingFields } from "../Sharing/members.ts";
import { ownershipEvolve, sharingEvolves } from "../Sharing/sharingEvolves.ts";
import { UserId } from "../User.id.ts";
import { Goal } from "./Goal.aggregate.ts";
import { GoalId } from "./Goal.id.ts";
import { Target } from "./target.ts";

export const GoalSummaryState = Schema.Struct({
  goalId: GoalId,
  ownerId: UserId,
  name: Schema.String,
  target: Target,
  deadline: CalendarDate,
  state: Schema.Literals(["open", "achieved", "abandoned"]),
  accounts: UsedIn,
  ...sharingFields,
});

export class GoalSummary extends Domain.View("GoalSummary", {
  from: [Goal],
  key: Goal,
  state: Schema.NullOr(GoalSummaryState),
  initial: null,
  evolve: {
    GoalCreated: (_, e, { source }) => ({
      goalId: source.id,
      ownerId: e.ownerId,
      name: e.name,
      target: e.target,
      deadline: e.deadline,
      state: "open" as const,
      accounts: [],
      ...notShared,
    }),
    GoalRenamed: (goal, e) => goal && { ...goal, name: e.name },
    GoalChanged: (goal, e) => goal && { ...goal, target: e.target, deadline: e.deadline },
    GoalUsedInAccount: (goal, e) =>
      goal && { ...goal, accounts: withAccount(goal.accounts, e.accountId) },
    GoalAchieved: (goal) => goal && { ...goal, state: "achieved" as const },
    GoalAbandoned: (goal) => goal && { ...goal, state: "abandoned" as const },
    ...sharingEvolves,
    OwnershipHandedOver: ownershipEvolve,
  },
}) {}
