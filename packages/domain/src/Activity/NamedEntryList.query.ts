import * as Domain from "@alchemy.run/domain";
import { streamOf } from "@alchemy.run/domain/Aggregate";
import * as Effect from "effect/Effect";
import { Account } from "../Account/Account.aggregate.ts";
import { AccountId } from "../Account/Account.id.ts";
import { AccountNotFound } from "../Account/AccountNotFound.rejection.ts";
import { entryPage, positionAt } from "../Account/entryCursor.ts";
import { EntryIndex } from "../Account/EntryIndex.projection.ts";
import { entryPageSize } from "../Account/EntryList.query.ts";
import { EntryStore } from "../Account/EntryStore.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { debtsByDate, OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import {
  OwnedDistributionPlans,
  sortedPlans,
} from "../DistributionPlan/OwnedDistributionPlans.view.ts";
import { AccountHistory } from "../History/History.projection.ts";
import { HistoryStore } from "../History/HistoryStore.ts";
import { InvalidCursor } from "../InvalidCursor.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
import { ActivityLogEntry } from "./ActivityLogEntry.ts";
import { knownMakers } from "./knownMakers.ts";
import { namedEntry } from "./namedEntry.ts";

export class NamedEntryList extends Domain.Query(
  "NamedEntryList",
  {
    middleware: [Session],
    input: { accountId: AccountId },
    success: ActivityLogEntry,
    paged: true,
    waitsFor: [
      ...usableViews,
      OwnedContacts,
      OwnedDebts,
      OwnedDistributionPlans,
      EntryIndex,
      AccountHistory,
    ],
    rejects: [AccountNotFound, InvalidCursor],
  },
  {
    description:
      "The entries of one of the accounts that the user owns or is a member of, as the activity log shows them, newest first by the date they happened. Entries of the same date are ordered by when they were recorded.",
  },
) {}

export const NamedEntryListLive = NamedEntryList.toLayer(
  Effect.gen(function* () {
    const { everythingOf, named } = yield* reader;
    const ownedContacts = yield* OwnedContacts;
    const ownedDebts = yield* OwnedDebts;
    const ownedPlans = yield* OwnedDistributionPlans;
    const { newestFirst } = yield* EntryStore;
    const history = yield* HistoryStore;
    return Effect.fn(function* ({ accountId }, { after, take }) {
      const userId = yield* CurrentUser;
      const { accounts, buckets, goals } = yield* everythingOf(userId);
      const account = accounts.find((one) => one.accountId === accountId);
      if (account === undefined) {
        return yield* new AccountNotFound({ account: accountId, similar: [] });
      }
      const position = after === undefined ? undefined : positionAt(after);
      if (after !== undefined && position === undefined) {
        return yield* new InvalidCursor({ cursor: after });
      }
      const { page, cursor } = entryPage(yield* newestFirst(accountId, position, take + 1), take);
      const stream = streamOf(Account.ref(accountId));
      const makers = new Set(page.map((entry) => entry.userId).filter((maker) => maker !== userId));
      const known = {
        accounts,
        buckets,
        goals,
        contacts: sortedContacts(yield* ownedContacts.get(userId).pipe(Effect.orDie)),
        debts: debtsByDate(yield* ownedDebts.get(userId).pipe(Effect.orDie)),
        plans: sortedPlans(yield* ownedPlans.get(userId).pipe(Effect.orDie)),
        reader: userId,
        people: makers.size === 0 ? [] : yield* named([...makers]),
        isKnownMaker: yield* knownMakers(
          history,
          page.flatMap((entry) =>
            entry.kind === "release" ? [{ stream, userId: entry.userId }] : [],
          ),
          { accounts, buckets, goals },
        ),
      };
      return { entries: page.map((entry) => namedEntry(entry, account, stream, known)), cursor };
    });
  }),
  { take: entryPageSize },
);
