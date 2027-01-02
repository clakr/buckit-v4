import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { reader } from "../Sharing/reader.ts";
import { AccountNameOrId } from "./AccountNameOrId.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { findAccount } from "./findAccount.ts";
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
      "One of the accounts that the user owns or is a member of, with its balance, its earmarks and its unallocated funds.",
  },
) {}

export const AccountDetailsLive = AccountDetails.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    return Effect.fn(function* ({ account }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      const found = findAccount(usable.accounts, account, userId, usable.people);
      if ("_tag" in found) return yield* found;
      return shownAccount(found, usable, userId);
    });
  }),
);
