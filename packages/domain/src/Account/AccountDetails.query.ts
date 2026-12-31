import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { OwnedBuckets, sortedBuckets } from "../Bucket/OwnedBuckets.view.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { AccountNameOrId } from "./AccountNameOrId.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { findAccount } from "./findAccount.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";
import { ShownAccount, shownAccount } from "./shownAccount.ts";

export class AccountDetails extends Domain.Query(
  "AccountDetails",
  {
    middleware: [Session],
    input: {
      account: AccountNameOrId,
    },
    success: ShownAccount,
    rejects: [AccountNotFound, SeveralAccountsMatch],
  },
  {
    description:
      "One of the user's own accounts, with its balance, its earmarks and its unallocated funds.",
  },
) {}

export const AccountDetailsLive = AccountDetails.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    const buckets = yield* OwnedBuckets;
    return Effect.fn(function* ({ account }) {
      const userId = yield* CurrentUser;
      const accounts = yield* owned.get(userId).pipe(Effect.orDie);
      const found = findAccount(sortedAccounts(accounts), account);
      if ("_tag" in found) return yield* found;
      return shownAccount(found, sortedBuckets(yield* buckets.get(userId).pipe(Effect.orDie)));
    });
  }),
);
