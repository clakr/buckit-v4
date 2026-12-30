import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { byName } from "../Name.ts";
import { Session } from "../Session.middleware.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";
import { OwnedAccounts } from "./OwnedAccounts.view.ts";

export class AccountList extends Domain.Query(
  "AccountList",
  { middleware: [Session], success: Schema.Array(AccountSummaryState) },
  { description: "The user's own accounts, each with its balance, in alphabetical order." },
) {}

export const AccountListLive = AccountList.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    return Effect.fn(function* () {
      const accounts = yield* owned.get(yield* CurrentUser).pipe(Effect.orDie);
      return Object.values(Option.getOrElse(accounts, () => ({}))).sort(byName);
    });
  }),
);
