import * as Domain from "@alchemy.run/domain";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { ShownAccount, shownAccount } from "../Account/shownAccount.ts";
import { NamedBucket } from "../Bucket/NamedBucket.ts";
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
import { isListed, ShownGoal } from "../Goal/shownGoal.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { Session } from "../Session.middleware.ts";
import { homeCurrenciesOf, Settings } from "../Settings/Settings.aggregate.ts";
import { ShownSettings, shownSettings } from "../Settings/shownSettings.ts";
import { pendingInvitations, ShownInvitation } from "../Sharing/pendingInvitations.ts";
import { reader } from "../Sharing/reader.ts";
import { purposePeopleField } from "../Sharing/shownPeople.ts";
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
      ).annotate({
        description:
          "What all open accounts hold together in each currency. A shared account counts in full for each of its people.",
      }),
      estimatedTotals: EstimatedTotals,
      accounts: Schema.Array(ShownAccount),
      buckets: Schema.Array(
        Schema.Struct({
          ...NamedBucket.fields,
          ...purposePeopleField,
          totals: ShownBucket.fields.totals,
        }),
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
      invitations: Schema.optionalKey(Schema.Array(ShownInvitation)).annotate({
        description:
          "Invitations to share other people's things, left out when there are none. Tell the user about them, and use answer_invitation only once they decide.",
      }),
    }),
  },
  {
    description:
      "Where the user stands: their settings with today's date, the real totals per currency, one estimated total in each of their home currencies, every open account with its balance, its earmarks and its unallocated funds, every open bucket with what it holds per currency, every open goal with its target, its deadline and its progress, every debt with something outstanding, and every open distribution plan with its lines. Closed accounts, buckets and plans, abandoned goals and settled debts are left out. An achieved goal is there while it holds money. What others share with the user is included, and says with whom it is shared.",
  },
) {}

export const OverviewLive = Overview.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    const pending = yield* pendingInvitations;
    const ownedContacts = yield* OwnedContacts;
    const ownedDebts = yield* OwnedDebts;
    const ownedPlans = yield* OwnedDistributionPlans;
    const readGoals = yield* goalReader;
    const settings = yield* Settings;
    const rates = yield* latestRates;
    return Effect.fn(function* () {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      const { accounts, buckets, goals } = usable;
      const invitations = yield* pending(userId);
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
        accounts: openAccounts.map((account) => shownAccount(account, usable, userId)),
        buckets: buckets
          .filter(({ closed }) => !closed)
          .map((bucket) => {
            const { bucketId, name, people, totals } = shownBucket(bucket, usable, userId);
            return { bucketId, name, ...(people === undefined ? {} : { people }), totals };
          }),
        goals: (yield* readGoals(userId, goals, usable))
          .filter(isListed)
          .map(({ ownerId: _, earmarks: __, ...goal }) => goal),
        debts: shownDebts(debts, contacts).filter(({ settled }) => !settled),
        distributionPlans: plans
          .filter(({ closed }) => !closed)
          .map((plan) => shownDistributionPlan(plan, { buckets, goals, contacts, debts })),
        debtTotals: owedTotals(debts),
        ...(invitations.length === 0 ? {} : { invitations }),
      };
    });
  }),
);
