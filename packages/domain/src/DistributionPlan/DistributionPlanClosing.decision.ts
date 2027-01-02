import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { NameChanged } from "../NameChanged.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { CloseDistributionPlan, DistributionPlanClosed } from "./CloseDistributionPlan.command.ts";
import { DistributionPlan, ownPlan } from "./DistributionPlan.aggregate.ts";
import { DistributionPlanNameClaim } from "./DistributionPlanNameClaim.aggregate.ts";
import { planNameClaimId } from "./DistributionPlanNameClaim.id.ts";
import { DistributionPlanNameFreed } from "./DistributionPlanNameFreed.event.ts";

export class DistributionPlanClosing extends Domain.Decision(CloseDistributionPlan, {
  reads: { plan: DistributionPlan, claim: DistributionPlanNameClaim },
  keyOf: (cmd) => ({ plan: cmd.planId, claim: planNameClaimId(cmd.ownerId, cmd.currentName) }),
  decide: Effect.fn(function* ({ plan, claim }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    const own = ownPlan(plan.state, plan.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (claim.state._tag !== "Claimed" || claim.state.planId !== plan.id) {
      return yield* new NameChanged({ name: own.name });
    }
    return [
      plan.record(new DistributionPlanClosed({ ownerId: cmd.ownerId, userId, agentId })),
      claim.record(new DistributionPlanNameFreed({ planId: plan.id })),
    ];
  }),
  reply: () => ({ command: "CloseDistributionPlan", input: {} }),
  transitions: {
    OnlyAnOpenPlanIsClosed: ({ before, after }) =>
      before.plan._tag === "Open" && after.plan._tag === "Closed",
    AClosedPlanFreesItsName: ({ after }) => after.claim._tag === "Free",
    APlanIsClosedOnlyByItsOwner: Effect.fn(function* ({ before }) {
      return before.plan._tag === "Open" && before.plan.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
