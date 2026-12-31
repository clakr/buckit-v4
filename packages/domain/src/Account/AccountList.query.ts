import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";

export class AccountList extends Domain.Query(
  "AccountList",
  {
    middleware: [Session],
    success: Schema.Array(AccountSummaryState),
    // Every write is followed by this list, so it also waits until the new entry can be listed.
    waitsFor: [OwnedAccounts, EntryIndex],
  },
  { description: "The user's own accounts, each with its balance, in alphabetical order." },
) {}

export const AccountListLive = AccountList.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    return Effect.fn(function* () {
      const accounts = yield* owned.get(yield* CurrentUser).pipe(Effect.orDie);
      return sortedAccounts(accounts);
    });
  }),
);
