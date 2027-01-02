import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentEmail } from "../CurrentEmail.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { isOn } from "../Sharing/members.ts";
import { NewOwnerHasName } from "../Sharing/NewOwnerHasName.rejection.ts";
import { NotMember } from "../Sharing/NotMember.rejection.ts";
import { OwnershipHandedOver } from "../Sharing/OwnershipHandedOver.event.ts";
import { Goal, ownOpenGoal } from "./Goal.aggregate.ts";
import { GoalNameClaim } from "./GoalNameClaim.aggregate.ts";
import { goalNameClaimId } from "./GoalNameClaim.id.ts";
import { GoalNameClaimed } from "./GoalNameClaimed.event.ts";
import { GoalNameFreed } from "./GoalNameFreed.event.ts";
import { HandOverGoal } from "./HandOverGoal.command.ts";

export class GoalHandingOver extends Domain.Decision(HandOverGoal, {
  reads: { goal: Goal, claim: GoalNameClaim, newClaim: GoalNameClaim },
  keyOf: (cmd) => ({
    goal: cmd.goalId,
    claim: goalNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: goalNameClaimId(cmd.newOwnerId, cmd.currentName),
  }),
  decide: Effect.fn(function* ({ goal, claim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownOpenGoal(goal.state, goal.id, userId);
    if (own._tag !== "Open") return yield* own;
    const { newOwnerId } = cmd;
    // The owner is never among the members, so they can't hand it over to themselves.
    if (newOwnerId === userId || !isOn(own, newOwnerId)) {
      return yield* new NotMember({ memberId: newOwnerId });
    }
    if (claim.state._tag !== "Claimed" || claim.state.goalId !== goal.id) {
      return yield* new NameChanged({ name: own.name });
    }
    if (newClaim.state._tag === "Claimed") return yield* new NewOwnerHasName();
    return [
      goal.record(
        new OwnershipHandedOver({
          goalId: goal.id,
          ownerId: newOwnerId,
          formerOwner: { userId, email: yield* CurrentEmail },
          userId,
          agentId,
        }),
      ),
      claim.record(new GoalNameFreed({ goalId: goal.id })),
      newClaim.record(new GoalNameClaimed({ goalId: goal.id })),
    ];
  }),
  reply: (_, events) => {
    const { ownerId } = recorded(events, "OwnershipHandedOver");
    return { command: "HandOverGoal", input: { newOwnerId: ownerId } };
  },
  transitions: {
    OnlyTheOwnerHandsOver: Effect.fn(function* ({ before }) {
      return before.goal._tag === "Open" && before.goal.ownerId === (yield* CurrentUser);
    }),
    TheNewOwnerHasItsNameClaimed: ({ after, command }) =>
      after.goal._tag === "Open" &&
      after.goal.ownerId === command.newOwnerId &&
      after.claim._tag === "Free" &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.goalId === command.goalId,
  },
}) {}
