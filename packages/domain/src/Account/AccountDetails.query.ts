import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { AccountNameOrId } from "./AccountNameOrId.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";
import { findAccount } from "./findAccount.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";

export class AccountDetails extends Domain.Query(
  "AccountDetails",
  {
    middleware: [Session],
    input: {
      account: AccountNameOrId,
    },
    success: AccountSummaryState,
    rejects: [AccountNotFound, SeveralAccountsMatch],
  },
  { description: "One of the user's own accounts, with its balance." },
) {}

export const AccountDetailsLive = AccountDetails.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    return Effect.fn(function* ({ account }) {
      const accounts = yield* owned.get(yield* CurrentUser).pipe(Effect.orDie);
      const found = findAccount(sortedAccounts(accounts), account);
      return "_tag" in found ? yield* found : found;
    });
  }),
);
