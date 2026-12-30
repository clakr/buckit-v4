import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { CurrentUser } from "../CurrentUser.context.ts";
import { Session } from "../Session.middleware.ts";
import { Account } from "./Account.aggregate.ts";
import { AccountId } from "./Account.id.ts";
import { AccountSummary, AccountSummaryState } from "./AccountSummary.view.ts";

export class AccountNotFound extends Domain.Rejection(
  "AccountNotFound",
  { accountId: AccountId },
  { description: "The user has no account with this ID." },
) {}

export class AccountDetails extends Domain.Query(
  "AccountDetails",
  {
    middleware: [Session],
    input: { accountId: AccountId },
    success: AccountSummaryState,
    rejects: [AccountNotFound],
  },
  { description: "One of the user's own accounts, with its balance." },
) {}

export const AccountDetailsLive = AccountDetails.toLayer(
  Effect.gen(function* () {
    const summaries = yield* AccountSummary;
    return Effect.fn(function* ({ accountId }) {
      const userId = yield* CurrentUser;
      const summary = Option.getOrNull(
        yield* summaries.get(Account.ref(accountId)).pipe(Effect.orDie),
      );
      if (summary?.ownerId !== userId) return yield* new AccountNotFound({ accountId });
      return summary;
    });
  }),
);
