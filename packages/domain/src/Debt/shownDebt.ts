import * as Schema from "effect/Schema";
import type { ContactId } from "../Contact/Contact.id.ts";
import { NamedContact } from "../Contact/NamedContact.ts";
import { byName } from "../Name.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { OwnedDebt } from "./OwnedDebts.view.ts";

type Owned = typeof OwnedDebt.Type;
type Contacts = ReadonlyArray<typeof NamedContact.Type>;

const { contactId: _, ...ownedFields } = OwnedDebt.fields;

/** A debt as a user reads it, with the name its contact has now. */
export const ShownDebt = Schema.Struct({
  ...ownedFields,
  contact: NamedContact,
  settled: Schema.Boolean.annotate({ description: "Whether nothing is outstanding." }),
});

/** The name a contact has now. The ID stands in for one that hasn't reached its view yet. */
export const contactNamed = (contacts: Contacts, contactId: ContactId) => ({
  contactId,
  name: contacts.find((contact) => contact.contactId === contactId)?.name ?? contactId,
});

const isSettled = ({ outstanding }: Pick<Owned, "outstanding">): boolean => outstanding === 0;

export const shownDebt = (
  { contactId, ...debt }: Owned,
  contacts: Contacts,
): typeof ShownDebt.Type => ({
  ...debt,
  contact: contactNamed(contacts, contactId),
  settled: isSettled(debt),
});

/** Debts as they are listed: by contact, and each contact's by the date they started. */
export const shownDebts = (debts: ReadonlyArray<Owned>, contacts: Contacts) =>
  debts.map((debt) => shownDebt(debt, contacts)).sort((a, b) => byName(a.contact, b.contact));

export const OwedTotals = Schema.Array(
  Schema.Struct({
    ...unitFields,
    owedByUser: Total.annotate({ description: "What the user still owes." }),
    owedToUser: Total.annotate({ description: "What contacts still owe the user." }),
  }),
);

/** What is still owed each way in each currency. */
export const owedTotals = (debts: ReadonlyArray<Owned>): typeof OwedTotals.Type =>
  perCurrency(debts.filter((debt) => !isSettled(debt))).map(({ currency, decimals, things }) => {
    const owed = (direction: Owned["direction"]) =>
      sumOf(things.flatMap((debt) => (debt.direction === direction ? [debt.outstanding] : [])));
    return {
      currency,
      decimals,
      owedByUser: owed("owedByUser"),
      owedToUser: owed("owedToUser"),
    };
  });
