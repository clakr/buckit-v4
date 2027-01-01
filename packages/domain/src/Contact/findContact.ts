import { matchingName } from "../Name.ts";
import { ContactNotFound } from "./ContactNotFound.rejection.ts";
import type { OwnedContact } from "./OwnedContacts.view.ts";
import { SeveralContactsMatch } from "./SeveralContactsMatch.rejection.ts";

type Owned = typeof OwnedContact.Type;

const idAndName = ({ contactId, name }: Owned) => ({ contactId, name });

/** The one contact with this whole name or ID, or why there isn't one. */
export const findContact = (
  contacts: ReadonlyArray<Owned>,
  contact: string,
): Owned | ContactNotFound | SeveralContactsMatch => {
  const { matches, similar } = matchingName(contacts, ({ contactId }) => contactId, contact);
  const [match, ...others] = matches;
  if (match === undefined) {
    return new ContactNotFound({ contact, similar: similar.map(idAndName) });
  }
  return others.length > 0
    ? new SeveralContactsMatch({ contact, matches: matches.map(idAndName) })
    : match;
};
