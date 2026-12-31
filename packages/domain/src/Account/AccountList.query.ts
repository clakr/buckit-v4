import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";
import { ShownAccount, shownAccount } from "./shownAccount.ts";

export class AccountList extends Domain.Query(
  "AccountList",
  {
    middleware: [Session],
    success: Schema.Array(ShownAccount),
    // Every write is followed by this list, so it also waits until the new entry can be listed.
    waitsFor: [OwnedAccounts, EntryIndex],
  },
  { description: "The user's own accounts, each with its balance, its earmarks and its unallocated funds, in alphabetical order." },
) {}

export const AccountListLive = AccountList.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    const buckets = yield* OwnedBuckets;
    return Effect.fn(function* () {
      const userId = yield* CurrentUser;
      const accounts = yield* owned.get(userId).pipe(Effect.orDie);
      const named = sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie));
      return sortedAccounts(accounts).map((account) => shownAccount(account, named));
    });
  }),
);
