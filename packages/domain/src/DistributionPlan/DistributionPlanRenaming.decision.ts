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
import { DistributionPlan, ownPlan } from "./DistributionPlan.aggregate.ts";
import { DistributionPlanNameClaim } from "./DistributionPlanNameClaim.aggregate.ts";
import { planNameClaimId } from "./DistributionPlanNameClaim.id.ts";
import { DistributionPlanNameClaimed } from "./DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameFreed } from "./DistributionPlanNameFreed.event.ts";
import { DistributionPlanNameTaken } from "./DistributionPlanNameTaken.rejection.ts";
import {
  DistributionPlanRenamed,
  RenameDistributionPlan,
} from "./RenameDistributionPlan.command.ts";

export class DistributionPlanRenaming extends Domain.Decision(RenameDistributionPlan, {
  reads: {
    plan: DistributionPlan,
    currentClaim: DistributionPlanNameClaim,
    newClaim: DistributionPlanNameClaim,
  },
  keyOf: (cmd) => ({
    plan: cmd.planId,
    currentClaim: planNameClaimId(cmd.ownerId, cmd.currentName),
    newClaim: planNameClaimId(cmd.ownerId, cmd.name),
  }),
  decide: Effect.fn(function* ({ plan, currentClaim, newClaim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownPlan(plan.state, plan.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (currentClaim.state._tag !== "Claimed" || currentClaim.state.planId !== plan.id) {
      return yield* new NameChanged({ name: own.name });
    }
    const renamed = plan.record(
      new DistributionPlanRenamed({ ownerId: cmd.ownerId, name: cmd.name, userId, agentId }),
    );
    if (newClaim.id === currentClaim.id) return [renamed];
    if (newClaim.state._tag === "Claimed") {
      return yield* new DistributionPlanNameTaken({ planId: newClaim.state.planId });
    }
    return [
      renamed,
      currentClaim.record(new DistributionPlanNameFreed({ planId: plan.id })),
      newClaim.record(new DistributionPlanNameClaimed({ planId: plan.id })),
    ];
  }),
  reply: (_, events) => {
    const { name } = recorded(events, "DistributionPlanRenamed");
    return { command: "RenameDistributionPlan", input: { name } };
  },
  transitions: {
    ARenamedDistributionPlanHasItsNameClaimed: ({ after, command }) =>
      after.plan._tag === "Open" &&
      after.plan.name === command.name &&
      after.newClaim._tag === "Claimed" &&
      after.newClaim.planId === command.planId,
  },
}) {}
