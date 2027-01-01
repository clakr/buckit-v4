import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { AchieveGoal, GoalAchieved } from "./AchieveGoal.command.ts";
import { Goal, ownOpenGoal } from "./Goal.aggregate.ts";
import { GoalNameClaim } from "./GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";

export class GoalAchieving extends Domain.Decision(AchieveGoal, {
  reads: { goal: Goal, claim: GoalNameClaim },
  keyOf: (cmd) => ({ goal: cmd.goalId, claim: goalNameClaimId(cmd.ownerId, cmd.currentName) }),
  decide: Effect.fn(function* ({ goal, claim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownOpenGoal(goal.state, goal.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (claim.state._tag !== "Claimed" || claim.state.goalId !== goal.id) {
      return yield* new NameChanged({ name: own.name });
    }
    return [
      goal.record(new GoalAchieved({ ownerId: cmd.ownerId, userId, agentId })),
      claim.record(new GoalNameFreed({ goalId: goal.id })),
    ];
  }),
  reply: () => ({ command: "AchieveGoal", input: {} }),
  transitions: {
    OnlyAnOpenGoalIsAchieved: ({ before, after }) =>
      before.goal._tag === "Open" && after.goal._tag === "Achieved",
    AnAchievedGoalFreesItsName: ({ after }) => after.claim._tag === "Free",
    AGoalIsAchievedOnlyByItsOwner: Effect.fn(function* ({ before }) {
      return before.goal._tag === "Open" && before.goal.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
