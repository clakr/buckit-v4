import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { BlankName } from "../BlankName.rejection.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { decimalsOf, isCurrency } from "../Currency.ts";
import { CurrentAgent } from "../CurrentAgent.context.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Debt } from "../Debt/Debt.aggregate.ts";
import {
  areLines,
  bucketsNamedBy,
  debtLinesOf,
  debtsNamedBy,
  earmarkLinesOf,
  goalsNamedBy,
  linesText,
  whyNotLines,
} from "../Distribution/lines.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { isBlank, isTooLong, longestName } from "../Name.ts";
import { NameTooLong } from "../NameTooLong.rejection.ts";
import { NotOwner } from "../NotOwner.rejection.ts";
import { recorded } from "../recorded.ts";
import { UnknownCurrency } from "../UnknownCurrency.rejection.ts";
import { isUuid } from "../Uuid.ts";
import {
  CreateDistributionPlan,
  DistributionPlanAlreadyExists,
  DistributionPlanCreated,
  InvalidDistributionPlanId,
} from "./CreateDistributionPlan.command.ts";
import { DistributionPlan } from "./DistributionPlan.aggregate.ts";
import { DistributionPlanNameClaim } from "./DistributionPlanNameClaim.aggregate.ts";
import { planNameClaimId } from "./DistributionPlanNameClaim.id.ts";
import { DistributionPlanNameClaimed } from "./DistributionPlanNameClaimed.event.ts";
import { DistributionPlanNameTaken } from "./DistributionPlanNameTaken.rejection.ts";
import { canBeNamed, whyNotNamed } from "./planLines.ts";

export class DistributionPlanCreation extends Domain.Decision(CreateDistributionPlan, {
  reads: {
    plan: DistributionPlan,
    claim: DistributionPlanNameClaim,
    buckets: Bucket,
    goals: Goal,
    debts: Debt,
  },
  keyOf: (cmd: CreateDistributionPlan) => ({
    plan: cmd.planId,
    claim: planNameClaimId(cmd.ownerId, cmd.name),
    buckets: bucketsNamedBy(cmd),
    goals: goalsNamedBy(cmd),
    debts: debtsNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ plan, claim, buckets, goals, debts }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    if (cmd.ownerId !== userId) return yield* new NotOwner();
    if (!isUuid(cmd.planId)) return yield* new InvalidDistributionPlanId({ planId: cmd.planId });
    if (plan.state._tag !== "Uncreated") {
      return yield* new DistributionPlanAlreadyExists({ planId: plan.id });
    }
    if (isBlank(cmd.name)) return yield* new BlankName();
    if (isTooLong(cmd.name)) return yield* new NameTooLong({ longest: longestName });
    if (claim.state._tag === "Claimed") {
      return yield* new DistributionPlanNameTaken({ planId: claim.state.planId });
    }
    const { currency } = cmd;
    if (!isCurrency(currency)) return yield* new UnknownCurrency({ currency });
    const unit = { currency, decimals: decimalsOf(currency) };
    if (!areLines(cmd)) return yield* Effect.fail(whyNotLines(cmd));
    const named = { buckets, goals, debts };
    if (!canBeNamed(named, unit, userId))
      return yield* Effect.fail(whyNotNamed(named, unit, userId));
    return [
      plan.record(
        new DistributionPlanCreated({
          planId: plan.id,
          ownerId: cmd.ownerId,
          name: cmd.name,
          ...unit,
          earmarks: earmarkLinesOf(cmd),
          debts: debtLinesOf(cmd),
          userId,
          agentId,
        }),
      ),
      claim.record(new DistributionPlanNameClaimed({ planId: plan.id })),
    ];
  }),
  reply: (_, events) => {
    const created = recorded(events, "DistributionPlanCreated");
    const { planId, ownerId, name, currency } = created;
    return {
      command: "CreateDistributionPlan",
      input: { planId, ownerId, name, currency, lines: linesText(created) },
    };
  },
  transitions: {
    APlanIsCreatedOnce: ({ before }) => before.plan._tag === "Uncreated",
    APlanIsCreatedWithItsNameClaimed: ({ after, command }) =>
      after.claim._tag === "Claimed" && after.claim.planId === command.planId,
    APlanIsCreatedForTheUserWhoAsked: Effect.fn(function* ({ after }) {
      return after.plan._tag === "Open" && after.plan.ownerId === (yield* CurrentUser);
    }),
  },
}) {}
