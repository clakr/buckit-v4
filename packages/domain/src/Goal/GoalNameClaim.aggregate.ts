import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { GoalId } from "./Goal.id.ts";
import { GoalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";

export class GoalNameClaim extends Domain.Aggregate("GoalNameClaim", {
  id: GoalNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { goalId: GoalId }),
  ]),
  initial: { _tag: "Free" },
  events: [GoalNameClaimed, GoalNameFreed],
  evolve: {
    GoalNameClaimed: (_, e) => ({ _tag: "Claimed" as const, goalId: e.goalId }),
    GoalNameFreed: () => ({ _tag: "Free" as const }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherGoal: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.goalId === before.goalId,
  },
}) {}
