import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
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
import { recorded } from "../recorded.ts";
import {
  ChangeDistributionPlan,
  DistributionPlanChanged,
} from "./ChangeDistributionPlan.command.ts";
import { DistributionPlan, ownPlan } from "./DistributionPlan.aggregate.ts";
import { canBeNamed, whyNotNamed } from "./planLines.ts";

export class DistributionPlanChanging extends Domain.Decision(ChangeDistributionPlan, {
  reads: { plan: DistributionPlan, buckets: Bucket, goals: Goal, debts: Debt },
  keyOf: (cmd: ChangeDistributionPlan) => ({
    plan: cmd.planId,
    buckets: bucketsNamedBy(cmd),
    goals: goalsNamedBy(cmd),
    debts: debtsNamedBy(cmd),
  }),
  decide: Effect.fn(function* ({ plan, buckets, goals, debts }, cmd) {
    const userId = yield* CurrentUser;
    const agentId = yield* CurrentAgent;
    const own = ownPlan(plan.state, plan.id, userId);
    if (own._tag !== "Open") return yield* own;
    if (!areLines(cmd)) return yield* Effect.fail(whyNotLines(cmd));
    const named = { buckets, goals, debts };
    if (!canBeNamed(named, own, userId)) return yield* Effect.fail(whyNotNamed(named, own, userId));
    return [
      plan.record(
        new DistributionPlanChanged({
          planId: plan.id,
          ownerId: own.ownerId,
          earmarks: earmarkLinesOf(cmd),
          debts: debtLinesOf(cmd),
          userId,
          agentId,
        }),
      ),
    ];
  }),
  reply: (_, events) => {
    const changed = recorded(events, "DistributionPlanChanged");
    return {
      command: "ChangeDistributionPlan",
      input: { planId: changed.planId, lines: linesText(changed) },
    };
  },
  transitions: {
    OnlyAnOpenPlanIsChangedAndOnlyByItsOwner: Effect.fn(function* ({ before, after }) {
      return (
        before.plan._tag === "Open" &&
        after.plan._tag === "Open" &&
        before.plan.ownerId === (yield* CurrentUser)
      );
    }),
    AChangedPlanKeepsItsNameAndCurrency: ({ before, after }) =>
      before.plan._tag === "Open" &&
      after.plan._tag === "Open" &&
      after.plan.name === before.plan.name &&
      after.plan.currency === before.plan.currency &&
      after.plan.decimals === before.plan.decimals,
  },
}) {}
