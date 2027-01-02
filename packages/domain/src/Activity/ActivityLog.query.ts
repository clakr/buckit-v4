import * as Domain from "@alchemy.run/domain";
import { streamOf } from "@alchemy.run/domain/Aggregate";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { Bucket } from "../Bucket/Bucket.aggregate.ts";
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
import type { PastEvent } from "../History/recordedEvents.ts";
import { InvalidCursor } from "../InvalidCursor.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { Settings } from "../Settings/Settings.aggregate.ts";
import { usersOf } from "../Sharing/members.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
import type { UserId } from "../User.id.ts";
import { ActivityLogEntry } from "./ActivityLogEntry.ts";
import { internalKinds, replacedBy, shownLogEntry, usersIn } from "./shownLogEntry.ts";

export class ActivityLog extends Domain.Query(
  "ActivityLog",
  {
    middleware: [Session],
    input: {},
    success: ActivityLogEntry,
    paged: true,
    waitsFor: [
      ...usableViews,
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
      "Every accepted change to the user's own and shared accounts, buckets, goals, contacts, debts, distribution plans and settings, the one recorded last first: what changed, the user and the agent that made it, the date it happened and when it was recorded. Closed accounts and buckets, and achieved and abandoned goals, are included. A transfer shows as two entries, one for each account, and so does part of a debt that went through an account: one for the debt and one for the account. A distribution is one entry of its account, and one more for each debt it paid on. Refused attempts, and connecting or revoking agents, aren't in it. Someone else's note is left out when their entry involves something that isn't shared with the user, and only an owner sees invitations that weren't accepted.",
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
    const { everythingOf, named } = yield* reader;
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
      const { accounts, buckets, goals } = yield* everythingOf(userId);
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
      const others = new Set(page.flatMap(({ event }) => usersIn(event, userId)));
      const people = others.size === 0 ? [] : yield* named([...others]);
      // Closing a shared bucket, for one, releases money in accounts that whoever closed it isn't on.
      const sharers = new Set([...accounts, ...buckets, ...goals].flatMap(usersOf));
      const byStranger = page.filter(
        ({ event }) => event._tag === "EarmarkReleased" && !sharers.has(event.userId),
      );
      const everOn =
        byStranger.length === 0
          ? []
          : yield* ofKinds(
              [...new Set(byStranger.map(({ stream }) => stream))],
              ["AccountOpened", "MemberJoined"],
            );
      const isKnownMaker = (past: PastEvent) =>
        !byStranger.includes(past) ||
        everOn.some(
          ({ stream, event }) =>
            stream === past.stream &&
            "userId" in event &&
            "userId" in past.event &&
            event.userId === past.event.userId,
        );
      const isOwn = ({ ownerId }: { readonly ownerId: UserId }) => ownerId === userId;
      const owned = [
        ...accounts.filter(isOwn).map(({ accountId }) => accountId),
        ...buckets.filter(isOwn).map(({ bucketId }) => bucketId),
        ...goals.filter(isOwn).map(({ goalId }) => goalId),
      ];
      const last = page.at(-1);
      return {
        entries: page.flatMap(
          (past) =>
            shownLogEntry(past, {
              accounts,
              buckets,
              goals,
              contacts,
              debts,
              plans,
              earlier,
              owned,
              reader: userId,
              people,
              isKnownMaker,
            }) ?? [],
        ),
        cursor: stored.length > take && last !== undefined ? cursorAt(last) : null,
      };
    });
  }),
  { take: activityPageSize },
);
