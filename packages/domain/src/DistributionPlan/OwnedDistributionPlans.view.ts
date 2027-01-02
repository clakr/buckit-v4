import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { linesFields } from "../Distribution/lines.ts";
import { byName } from "../Name.ts";
import { unitFields } from "../perCurrency.ts";
import { UserId } from "../User.id.ts";
import { DistributionPlan } from "./DistributionPlan.aggregate.ts";
import { DistributionPlanId } from "./DistributionPlan.id.ts";

export const OwnedDistributionPlan = Schema.Struct({
  planId: DistributionPlanId,
  name: Schema.String,
  ...unitFields,
  ...linesFields,
  closed: Schema.Boolean,
});

type Plan = typeof OwnedDistributionPlan.Type;
type Owned = Readonly<Record<DistributionPlanId, Plan>>;

const withChange = (
  plans: Owned,
  planId: DistributionPlanId,
  change: Partial<Pick<Plan, "name" | "earmarks" | "debts" | "closed">>,
): Owned => {
  const plan = plans[planId];
  return plan === undefined ? plans : { ...plans, [planId]: { ...plan, ...change } };
};

export class OwnedDistributionPlans extends Domain.View("OwnedDistributionPlans", {
  from: [DistributionPlan],
  key: UserId,
  keyOf: {
    DistributionPlanCreated: ({ event }) => event.ownerId,
    DistributionPlanRenamed: ({ event }) => event.ownerId,
    DistributionPlanChanged: ({ event }) => event.ownerId,
    DistributionPlanClosed: ({ event }) => event.ownerId,
  },
  state: Schema.Record(DistributionPlanId, OwnedDistributionPlan),
  initial: {},
  evolve: {
    DistributionPlanCreated: (plans, e, { source }) => ({
      ...plans,
      [source.id]: {
        planId: source.id,
        name: e.name,
        currency: e.currency,
        decimals: e.decimals,
        earmarks: e.earmarks,
        debts: e.debts,
        closed: false,
      },
    }),
    DistributionPlanRenamed: (plans, e, { source }) =>
      withChange(plans, source.id, { name: e.name }),
    DistributionPlanChanged: (plans, e, { source }) =>
      withChange(plans, source.id, { earmarks: e.earmarks, debts: e.debts }),
    DistributionPlanClosed: (plans, _, { source }) =>
      withChange(plans, source.id, { closed: true }),
  },
}) {}

export const sortedPlans = (owned: Option.Option<Readonly<Record<string, Plan>>>) =>
  Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
