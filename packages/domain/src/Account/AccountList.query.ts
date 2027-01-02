import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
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
    waitsFor: [...usableViews, EntryIndex, ...histories],
  },
  {
    description:
      "The open accounts that the user owns or is a member of, each with its balance, its earmarks and its unallocated funds, in alphabetical order. Closed ones can be included.",
  },
) {}

export const AccountListLive = AccountList.toLayer(
  Effect.gen(function* () {
    const { everythingOf } = yield* reader;
    return Effect.fn(function* ({ includeClosed = false }) {
      const userId = yield* CurrentUser;
      const usable = yield* everythingOf(userId);
      return usable.accounts
        .filter(({ closed }) => includeClosed || !closed)
        .map((account) => shownAccount(account, usable, userId));
    });
  }),
);
