import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { nameKey } from "../Name.ts";
import { Session } from "../Session.middleware.ts";
import { AccountId } from "./Account.id.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";

const NamedAccount = Schema.Struct({ accountId: AccountId, name: Schema.String });

export class AccountNotFound extends Domain.Rejection(
  "AccountNotFound",
  { account: Schema.String, similar: Schema.Array(NamedAccount) },
  {
    description:
      "The user has no account with this name or ID. Accounts whose names contain it are listed.",
  },
) {}

export class SeveralAccountsMatch extends Domain.Rejection(
  "SeveralAccountsMatch",
  { account: Schema.String, matches: Schema.Array(NamedAccount) },
  { description: "Several of the user's accounts match. They are listed, to pick one by its ID." },
) {}

export class AccountDetails extends Domain.Query(
  "AccountDetails",
  {
    middleware: [Session],
    input: {
      account: Schema.String.annotate({
        description: "The account's whole name, ignoring case and spacing, or its ID.",
      }),
    },
    success: AccountSummaryState,
    rejects: [AccountNotFound, SeveralAccountsMatch],
  },
  { description: "One of the user's own accounts, with its balance." },
) {}

const idAndName = ({ accountId, name }: typeof AccountSummaryState.Type) => ({ accountId, name });

export const AccountDetailsLive = AccountDetails.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    return Effect.fn(function* ({ account }) {
      const state = yield* owned.get(yield* CurrentUser).pipe(Effect.orDie);
      const accounts = sortedAccounts(state);
      const wanted = nameKey(account);
      const [match, ...others] = accounts.filter(
        ({ accountId, name }) => accountId === wanted || nameKey(name) === wanted,
      );
      if (match === undefined) {
        const similar = accounts.filter(({ name }) => nameKey(name).includes(wanted)).map(idAndName);
        return yield* new AccountNotFound({ account, similar });
      }
      if (others.length > 0) {
        return yield* new SeveralAccountsMatch({ account, matches: [match, ...others].map(idAndName) });
      }
      return match;
    });
  }),
);
