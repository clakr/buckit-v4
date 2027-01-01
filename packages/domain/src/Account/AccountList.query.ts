import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { OwnedGoals, sortedGoals } from "../Goal/OwnedGoals.view.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";
import { ShownAccount, shownAccount } from "./shownAccount.ts";

export class AccountList extends Domain.Query(
  "AccountList",
  {
    middleware: [Session],
    input: {
      includeClosed: Schema.optionalKey(Schema.Boolean).annotate({
        description: "Whether to list closed accounts too. They are left out by default.",
      }),
    },
    success: Schema.Array(ShownAccount),
    // Every write is followed by this list, so it also waits until the new entry can be listed
    // and a backup would hold it.
    waitsFor: [OwnedAccounts, EntryIndex, ...histories],
  },
  {
    description:
      "The user's own open accounts, each with its balance, its earmarks and its unallocated funds, in alphabetical order. Closed ones can be included.",
  },
) {}

export const AccountListLive = AccountList.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    const buckets = yield* OwnedBuckets;
    const goals = yield* OwnedGoals;
    return Effect.fn(function* ({ includeClosed = false }) {
      const userId = yield* CurrentUser;
      const accounts = yield* owned.get(userId).pipe(Effect.orDie);
      const own = {
        buckets: sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie)),
        goals: sortedGoals(yield* goals.get(userId).pipe(Effect.orDie)),
      };
      return sortedAccounts(accounts)
        .filter(({ closed }) => includeClosed || !closed)
        .map((account) => shownAccount(account, own));
    });
  }),
);
