import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { EntryIndex } from "../Account/EntryIndex.projection.ts";
import { OwnedAccounts } from "../Account/OwnedAccounts.view.ts";
import { ContactNameOrId } from "../Contact/ContactNameOrId.ts";
import { ContactNotFound } from "../Contact/ContactNotFound.rejection.ts";
import { findContact } from "../Contact/findContact.ts";
import { OwnedContacts, sortedContacts } from "../Contact/OwnedContacts.view.ts";
import { SeveralContactsMatch } from "../Contact/SeveralContactsMatch.rejection.ts";
import { CurrentUser } from "../CurrentUser.context.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { debtsByDate, OwnedDebts } from "./OwnedDebts.view.ts";
import { ShownDebt, shownDebts } from "./shownDebt.ts";

export class DebtList extends Domain.Query(
  "DebtList",
  {
    middleware: [Session],
    input: {
      contact: Schema.optionalKey(ContactNameOrId),
      includeSettled: Schema.optionalKey(Schema.Boolean).annotate({
        description: "Whether to list settled debts too. They are left out by default.",
      }),
    },
    success: Schema.Array(ShownDebt),
    rejects: [ContactNotFound, SeveralContactsMatch],
    // Writes about debts are followed by this list, so it also waits until what they did to an
    // account can be listed and a backup would hold what was written.
    waitsFor: [OwnedDebts, OwnedContacts, OwnedAccounts, EntryIndex, ...histories],
  },
  {
    description:
      "The user's own debts with something outstanding, those they owe and those they are owed, in alphabetical order of their contacts. It can be limited to one contact, and settled debts can be included.",
  },
) {}

export const DebtListLive = DebtList.toLayer(
  Effect.gen(function* () {
    const debts = yield* OwnedDebts;
    const contacts = yield* OwnedContacts;
    return Effect.fn(function* ({ contact, includeSettled = false }) {
      const userId = yield* CurrentUser;
      const known = sortedContacts(yield* contacts.get(userId).pipe(Effect.orDie));
      const only = contact === undefined ? undefined : findContact(known, contact);
      if (only !== undefined && "_tag" in only) return yield* only;
      const owned = debtsByDate(yield* debts.get(userId).pipe(Effect.orDie));
      return shownDebts(
        owned.filter(({ contactId }) => only === undefined || contactId === only.contactId),
        known,
      ).filter(({ settled }) => includeSettled || !settled);
    });
  }),
);
