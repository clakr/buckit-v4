import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { CurrentUser } from "../CurrentUser.context.ts";
import { OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import { InvalidCursor } from "../InvalidCursor.rejection.ts";
import { Session } from "../Session.middleware.ts";
import { reader, usableViews } from "../Sharing/reader.ts";
import { AccountNameOrId } from "./AccountNameOrId.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import { EntryIndex } from "./EntryIndex.projection.ts";
import { AccountEntry, type EntryPosition, EntryStore } from "./EntryStore.ts";
import { findAccount } from "./findAccount.ts";
import { withReadableNote } from "./privateNote.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";

export class EntryList extends Domain.Query(
  "EntryList",
  {
    middleware: [Session],
    input: { account: AccountNameOrId },
    success: AccountEntry,
    paged: true,
    waitsFor: [...usableViews, OwnedDebts, EntryIndex],
    rejects: [AccountNotFound, SeveralAccountsMatch, InvalidCursor],
  },
  {
    description:
      "The entries of one of the accounts that the user owns or is a member of, newest first by the date they happened. Entries of the same date are ordered by when they were recorded. Someone else's note is left out when their entry involves something that isn't shared with the user.",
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
    const { accountsOf, purposesOf, named } = yield* reader;
    const ownedDebts = yield* OwnedDebts;
    const { newestFirst } = yield* EntryStore;
    return Effect.fn(function* ({ account }, { after, take }) {
      const userId = yield* CurrentUser;
      const accounts = yield* accountsOf(userId);
      // Who owns an account is only said when it can't be found by what was given.
      const sharedBy = accounts.flatMap(({ ownerId }) => (ownerId === userId ? [] : [ownerId]));
      const match = findAccount(accounts, account, userId, []);
      const found =
        "_tag" in match && sharedBy.length > 0
          ? findAccount(accounts, account, userId, yield* named([...new Set(sharedBy)]))
          : match;
      if ("_tag" in found) return yield* found;
      const position = after === undefined ? undefined : positionAt(after);
      if (after !== undefined && position === undefined) {
        return yield* new InvalidCursor({ cursor: after });
      }
      const stored = yield* newestFirst(found.accountId, position, take + 1);
      const page = stored.slice(0, take);
      const last = page.at(-1);
      const debts = Object.values(
        Option.getOrElse(yield* ownedDebts.get(userId).pipe(Effect.orDie), () => ({})),
      );
      const usable = { accounts, ...(yield* purposesOf(userId)), debts };
      return {
        entries: page.map(({ entry }) => withReadableNote(entry, usable, userId)),
        cursor: stored.length > take && last !== undefined ? cursorAt(last) : null,
      };
    });
  }),
  { take: entryPageSize },
);
