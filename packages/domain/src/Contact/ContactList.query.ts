import * as Domain from "@alchemy.run/domain";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { CurrentUser } from "../CurrentUser.context.ts";
import { debtsByDate, OwnedDebts } from "../Debt/OwnedDebts.view.ts";
import { OwedTotals, owedTotals } from "../Debt/shownDebt.ts";
import { histories } from "../History/History.projection.ts";
import { Session } from "../Session.middleware.ts";
import { NamedContact } from "./NamedContact.ts";
import { OwnedContacts, sortedContacts } from "./OwnedContacts.view.ts";

/** A contact as a user reads it, with what is still owed each way. */
export const ShownContact = Schema.Struct({
  ...NamedContact.fields,
  totals: OwedTotals.annotate({
    description: "What is outstanding on all debts with the contact, in each currency.",
  }),
});

export class ContactList extends Domain.Query(
  "ContactList",
  {
    middleware: [Session],
    input: {},
    success: Schema.Array(ShownContact),
    // Writes about contacts are followed by this list, so it also waits until a backup would hold
    // what was written.
    waitsFor: [OwnedContacts, OwnedDebts, ...histories],
  },
  {
    description:
      "All of the user's own contacts, each with what is still owed each way in each currency, in alphabetical order.",
  },
) {}

export const ContactListLive = ContactList.toLayer(
  Effect.gen(function* () {
    const contacts = yield* OwnedContacts;
    const debts = yield* OwnedDebts;
    return Effect.fn(function* () {
      const userId = yield* CurrentUser;
      const owned = debtsByDate(yield* debts.get(userId).pipe(Effect.orDie));
      return sortedContacts(yield* contacts.get(userId).pipe(Effect.orDie)).map(
        ({ contactId, name }) => ({
          contactId,
          name,
          totals: owedTotals(owned.filter((debt) => debt.contactId === contactId)),
        }),
      );
    });
  }),
);
