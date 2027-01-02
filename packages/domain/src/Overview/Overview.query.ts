import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { ShownAccount, shownAccount } from "../Account/shownAccount.ts";
import { NamedBucket } from "../Bucket/NamedBucket.ts";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { ShownBucket, shownBucket } from "../Bucket/shownBucket.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { debtsByDate, OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import { OwedTotals, owedTotals, ShownDebt, shownDebts } from "../Debt/shownDebt.ts";
import {
  OwnedDistributionPlans,
  sortedPlans,
} from "../DistributionPlan/OwnedDistributionPlans.view.ts";
import {
  ShownDistributionPlan,
  shownDistributionPlan,
} from "../DistributionPlan/shownDistributionPlan.ts";
import { latestRates } from "../ExchangeRate/latestRates.ts";
import { goalReader } from "../Goal/goalReader.ts";
import { OwnedGoals, sortedGoals } from "../Goal/OwnedGoals.view.ts";
import { isListed, ShownGoal } from "../Goal/shownGoal.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { Session } from "../Session.middleware.ts";
import { homeCurrenciesOf, Settings } from "../Settings/Settings.aggregate.ts";
import { ShownSettings, shownSettings } from "../Settings/shownSettings.ts";
import { EstimatedTotals, estimatedTotals, needsRates } from "./estimatedTotal.ts";

const { ownerId: _, earmarks: __, ...goalFields } = ShownGoal.fields;

export class Overview extends Domain.Query(
  "Overview",
  {
    middleware: [Session],
    input: {},
    success: Schema.Struct({
      settings: ShownSettings,
      totals: Schema.Array(
        Schema.Struct({
          ...unitFields,
          balance: Total,
          unallocated: Total.annotate({
            description:
              "The accounts' unallocated funds added up. An account whose unallocated funds are below zero lowers it.",
          }),
        }),
      ).annotate({ description: "What all open accounts hold together in each currency." }),
      estimatedTotals: EstimatedTotals,
      accounts: Schema.Array(ShownAccount),
      buckets: Schema.Array(
        Schema.Struct({ ...NamedBucket.fields, totals: ShownBucket.fields.totals }),
      ),
      goals: Schema.Array(Schema.Struct(goalFields)),
      debts: Schema.Array(ShownDebt),
      distributionPlans: Schema.Array(ShownDistributionPlan).annotate({
        description: "How the user usually splits money. distribute_money applies one.",
      }),
      debtTotals: OwedTotals.annotate({
        description:
          "What is outstanding on all debts in each currency. It isn't part of any other total: those are only what the accounts hold.",
      }),
    }),
  },
  {
    description:
      "Where the user stands: their settings with today's date, the real totals per currency, one estimated total in each of their home currencies, every open account with its balance, its earmarks and its unallocated funds, every open bucket with what it holds per currency, every open goal with its target, its deadline and its progress, every debt with something outstanding, and every open distribution plan with its lines. Closed accounts, buckets and plans, abandoned goals and settled debts are left out. An achieved goal is there while it holds money.",
  },
) {}

export const OverviewLive = Overview.toLayer(
  Effect.gen(function* () {
    const ownedAccounts = yield* OwnedAccounts;
    const ownedBuckets = yield* OwnedBuckets;
    const ownedGoals = yield* OwnedGoals;
    const ownedContacts = yield* OwnedContacts;
    const ownedDebts = yield* OwnedDebts;
    const ownedPlans = yield* OwnedDistributionPlans;
    const readGoals = yield* goalReader;
    const settings = yield* Settings;
    const rates = yield* latestRates;
    return Effect.fn(function* () {
      const userId = yield* CurrentUser;
      const accounts = sortedAccounts(yield* ownedAccounts.get(userId).pipe(Effect.orDie));
      const buckets = sortedBuckets(yield* ownedBuckets.get(userId).pipe(Effect.orDie));
      const goals = sortedGoals(yield* ownedGoals.get(userId).pipe(Effect.orDie));
      const contacts = sortedContacts(yield* ownedContacts.get(userId).pipe(Effect.orDie));
      const debts = debtsByDate(yield* ownedDebts.get(userId).pipe(Effect.orDie));
      const plans = sortedPlans(yield* ownedPlans.get(userId).pipe(Effect.orDie));
      const openAccounts = accounts.filter(({ closed }) => !closed);
      const own = yield* settings.get(userId);
      const homeCurrencies = homeCurrenciesOf(own);
      const totals = perCurrency(openAccounts).map(({ currency, decimals, things }) => ({
        currency,
        decimals,
        balance: sumOf(things.map(({ balance }) => balance)),
        unallocated: sumOf(things.map(({ unallocated }) => unallocated)),
      }));
      return {
        settings: shownSettings(own, yield* DateTime.now),
        totals,
        estimatedTotals: estimatedTotals(
          totals,
          homeCurrencies,
          needsRates(totals, homeCurrencies) ? yield* rates : {},
        ),
        accounts: openAccounts.map((account) => shownAccount(account, { buckets, goals })),
        buckets: buckets
          .filter(({ closed }) => !closed)
          .map((bucket) => {
            const { bucketId, name, totals } = shownBucket(bucket, openAccounts);
            return { bucketId, name, totals };
          }),
        goals: (yield* readGoals(userId, goals, accounts))
          .filter(isListed)
          .map(({ ownerId: _, earmarks: __, ...goal }) => goal),
        debts: shownDebts(debts, contacts).filter(({ settled }) => !settled),
        distributionPlans: plans
          .filter(({ closed }) => !closed)
          .map((plan) => shownDistributionPlan(plan, { buckets, goals, contacts, debts })),
        debtTotals: owedTotals(debts),
      };
    });
  }),
);
