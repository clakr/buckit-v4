import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { debtsByDate, OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import { OwnedGoals, sortedGoals } from "../Goal/OwnedGoals.view.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { OwnedDistributionPlans, sortedPlans } from "./OwnedDistributionPlans.view.ts";
import { ShownDistributionPlan, shownDistributionPlan } from "./shownDistributionPlan.ts";

export class DistributionPlanList extends Domain.Query(
  "DistributionPlanList",
  {
    middleware: [Session],
    input: {
      includeClosed: Schema.optionalKey(Schema.Boolean).annotate({
        description: "Whether to list closed plans too. They are left out by default.",
      }),
    },
    success: Schema.Array(ShownDistributionPlan),
    // Writes about plans are followed by this list, so it also waits until a backup would hold what
    // was written.
    waitsFor: [
      OwnedDistributionPlans,
      OwnedBuckets,
      OwnedGoals,
      OwnedContacts,
      OwnedDebts,
      ...histories,
    ],
  },
  {
    description:
      "The user's own open distribution plans with their lines, in alphabetical order. Closed ones can be included.",
  },
) {}

export const DistributionPlanListLive = DistributionPlanList.toLayer(
  Effect.gen(function* () {
    const plans = yield* OwnedDistributionPlans;
    const buckets = yield* OwnedBuckets;
    const goals = yield* OwnedGoals;
    const contacts = yield* OwnedContacts;
    const debts = yield* OwnedDebts;
    return Effect.fn(function* ({ includeClosed = false }) {
      const userId = yield* CurrentUser;
      const names = {
        buckets: sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie)),
        goals: sortedGoals(yield* goals.get(userId).pipe(Effect.orDie)),
        contacts: sortedContacts(yield* contacts.get(userId).pipe(Effect.orDie)),
        debts: debtsByDate(yield* debts.get(userId).pipe(Effect.orDie)),
      };
      return sortedPlans(yield* plans.get(userId).pipe(Effect.orDie))
        .filter(({ closed }) => includeClosed || !closed)
        .map((plan) => shownDistributionPlan(plan, names));
    });
  }),
);
