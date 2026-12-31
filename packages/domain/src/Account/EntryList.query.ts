import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import { CurrentUser } from "../CurrentUser.context.ts";
import { InvalidCursor } from "../InvalidCursor.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { AccountNameOrId } from "./AccountNameOrId.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
import { AccountEntry, type EntryPosition, EntryStore } from "./EntryStore.ts";
import { findAccount } from "./findAccount.ts";
import { OwnedAccounts, sortedAccounts } from "./OwnedAccounts.view.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";

export class EntryList extends Domain.Query(
  "EntryList",
  {
    middleware: [Session],
    input: { account: AccountNameOrId },
    success: AccountEntry,
    paged: true,
    waitsFor: [OwnedAccounts, EntryIndex],
    rejects: [AccountNotFound, SeveralAccountsMatch, InvalidCursor],
  },
  {
    description:
      "The entries of one of the user's own accounts, newest first by the date they happened. Entries of the same date are ordered by when they were recorded.",
  },
) {}

export const entryPageSize = { default: 50, max: 200 };

const cursorAt = ({ date, place }: EntryPosition) => `${date}:${place}`;

const positionAt = (cursor: string): EntryPosition | undefined => {
  const [, date, place] = /^(\d{4}-\d{2}-\d{2}):(\d{1,15})$/.exec(cursor) ?? [];
  return date === undefined || place === undefined ? undefined : { date, place: Number(place) };
};

export const EntryListLive = EntryList.toLayer(
  Effect.gen(function* () {
    const owned = yield* OwnedAccounts;
    const { newestFirst } = yield* EntryStore;
    return Effect.fn(function* ({ account }, { after, take }) {
      const accounts = yield* owned.get(yield* CurrentUser).pipe(Effect.orDie);
      const found = findAccount(sortedAccounts(accounts), account);
      if ("_tag" in found) return yield* found;
      const position = after === undefined ? undefined : positionAt(after);
      if (after !== undefined && position === undefined) {
        return yield* new InvalidCursor({ cursor: after });
      }
      const stored = yield* newestFirst(found.accountId, position, take + 1);
      const page = stored.slice(0, take);
      const last = page.at(-1);
      return {
        entries: page.map(({ entry }) => entry),
        cursor: stored.length > take && last !== undefined ? cursorAt(last) : null,
      };
    });
  }),
  { take: entryPageSize },
);
