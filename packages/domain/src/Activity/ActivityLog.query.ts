import * as Domain from "@alchemy.run/domain";
import { streamOf } from "@alchemy.run/domain/Aggregate";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { OwnedAccounts, sortedAccounts } from "../Account/OwnedAccounts.view.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { Contact } from "../Contact/Contact.aggregate.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Debt } from "../Debt/Debt.aggregate.ts";
import { debtsByDate, OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import { DistributionPlan } from "../DistributionPlan/DistributionPlan.aggregate.ts";
import {
  OwnedDistributionPlans,
  sortedPlans,
} from "../DistributionPlan/OwnedDistributionPlans.view.ts";
import { Goal } from "../Goal/Goal.aggregate.ts";
import { OwnedGoals, sortedGoals } from "../Goal/OwnedGoals.view.ts";
import {
  AccountHistory,
  BucketHistory,
  ContactHistory,
  DebtHistory,
  DistributionPlanHistory,
  GoalHistory,
  SettingsHistory,
} from "../History/History.projection.ts";
import { type HistoryPosition, HistoryStore } from "../History/HistoryStore.ts";
import { InvalidCursor } from "../InvalidCursor.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import { ActivityLogEntry } from "./ActivityLogEntry.ts";
import { internalKinds, replacedBy, shownLogEntry } from "./shownLogEntry.ts";

export class ActivityLog extends Domain.Query(
  "ActivityLog",
  {
    middleware: [Session],
    input: {},
    success: ActivityLogEntry,
    paged: true,
    waitsFor: [
      OwnedAccounts,
      OwnedBuckets,
      OwnedGoals,
      OwnedContacts,
      OwnedDebts,
      OwnedDistributionPlans,
      AccountHistory,
      BucketHistory,
      GoalHistory,
      ContactHistory,
      DebtHistory,
      DistributionPlanHistory,
      SettingsHistory,
    ],
    rejects: [InvalidCursor],
  },
  {
    description:
      "Every accepted change to the user's accounts, buckets, goals, contacts, debts, distribution plans and settings, the one recorded last first: what changed, the user and the agent that made it, the date it happened and when it was recorded. Closed accounts and buckets, and achieved and abandoned goals, are included. A transfer shows as two entries, one for each account, and so does part of a debt that went through an account: one for the debt and one for the account. A distribution is one entry of its account, and one more for each debt it paid on. Refused attempts, and connecting or revoking agents, aren't in it.",
  },
) {}

export const activityPageSize = { default: 50, max: 200 };

const cursorAt = ({ recordedAt, place, stream }: HistoryPosition) =>
  `${recordedAt}|${place}|${stream}`;

const positionAt = (cursor: string): HistoryPosition | undefined => {
  const [, recordedAt, place, stream] =
    /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z)\|(\d{1,15})\|(.+)$/.exec(cursor) ?? [];
  return recordedAt === undefined || place === undefined || stream === undefined
    ? undefined
    : { recordedAt, place: Number(place), stream };
};

export const ActivityLogLive = ActivityLog.toLayer(
  Effect.gen(function* () {
    const ownedAccounts = yield* OwnedAccounts;
    const ownedBuckets = yield* OwnedBuckets;
    const ownedGoals = yield* OwnedGoals;
    const ownedContacts = yield* OwnedContacts;
    const ownedDebts = yield* OwnedDebts;
    const ownedPlans = yield* OwnedDistributionPlans;
    const { newestFirst, ofKinds } = yield* HistoryStore;
    return Effect.fn(function* (_, { after, take }) {
      const userId = yield* CurrentUser;
      const position = after === undefined ? undefined : positionAt(after);
      if (after !== undefined && position === undefined) {
        return yield* new InvalidCursor({ cursor: after });
      }
      const accounts = sortedAccounts(yield* ownedAccounts.get(userId).pipe(Effect.orDie));
      const buckets = sortedBuckets(yield* ownedBuckets.get(userId).pipe(Effect.orDie));
      const goals = sortedGoals(yield* ownedGoals.get(userId).pipe(Effect.orDie));
      const contacts = sortedContacts(yield* ownedContacts.get(userId).pipe(Effect.orDie));
      const debts = debtsByDate(yield* ownedDebts.get(userId).pipe(Effect.orDie));
      const plans = sortedPlans(yield* ownedPlans.get(userId).pipe(Effect.orDie));
      const visible = [
        ...accounts.map(({ accountId }) => streamOf(Account.ref(accountId))),
        ...buckets.map(({ bucketId }) => streamOf(Bucket.ref(bucketId))),
        ...goals.map(({ goalId }) => streamOf(Goal.ref(goalId))),
        ...contacts.map(({ contactId }) => streamOf(Contact.ref(contactId))),
        ...debts.map(({ debtId }) => streamOf(Debt.ref(debtId))),
        ...plans.map(({ planId }) => streamOf(DistributionPlan.ref(planId))),
        streamOf(Settings.ref(userId)),
      ];
      const stored = yield* newestFirst(visible, internalKinds, position, take + 1);
      const page = stored.slice(0, take);
      const replacing = page.filter((past) => replacedBy(past).length > 0);
      const earlier =
        replacing.length === 0
          ? []
          : yield* ofKinds(
              [...new Set(replacing.map(({ stream }) => stream))],
              [...new Set(replacing.flatMap(replacedBy))],
            );
      const last = page.at(-1);
      return {
        entries: page.flatMap(
          (past) =>
            shownLogEntry(past, { accounts, buckets, goals, contacts, debts, plans, earlier }) ??
            [],
        ),
        cursor: stored.length > take && last !== undefined ? cursorAt(last) : null,
      };
    });
  }),
  { take: activityPageSize },
);
