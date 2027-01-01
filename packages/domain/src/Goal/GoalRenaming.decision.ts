import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { Goal, ownOpenGoal } from "./Goal.aggregate.ts";
import { GoalNameClaim } from "./GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { GoalNameTaken } from "./GoalNameTaken.rejection.ts";
import { GoalRenamed, RenameGoal } from "./RenameGoal.command.ts";

export class GoalRenaming extends Domain.Decision(RenameGoal, {
  reads: { goal: Goal, currentClaim: GoalNameClaim, newClaim: GoalNameClaim },
  keyOf: (cmd) => ({
    goal: cmd.goalId,
    currentClaim: goalNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: goalNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ goal, currentClaim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownOpenGoal(goal.state, goal.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (currentClaim.state._tag !== "Claimed" || currentClaim.state.goalId !== goal.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const renamed = goal.record(
      new GoalRenamed({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId }),
    );
    if (newClaim.id === currentClaim.id) return [renamed];
    if (newClaim.state._tag === "Claimed") {
      return yield* new GoalNameTaken({ goalId: newClaim.state.goalId });
    }
    return [
      renamed,
      currentClaim.record(new GoalNameFreed({ goalId: goal.id })),
      newClaim.record(new GoalNameClaimed({ goalId: goal.id })),
    ];
  }),
  reply: (_, events) => {
    const { name } = recorded(events, "GoalRenamed");
    return { command: "RenameGoal", input: { name } };
  },
  transitions: {
    ARenamedGoalHasItsNameClaimed: ({ after, command }) =>
      after.goal._tag === "Open" &&
      after.goal.name === command.name &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.goalId === command.goalId,
  },
}) {}
