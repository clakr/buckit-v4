import { matchingName } from "../Name.ts";
import type { Person } from "../People.ts";
import { ownerOf } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import type { AccountSummaryState } from "./AccountSummary.view.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";

type Summary = typeof AccountSummaryState.Type;

/** The one account with this whole name or ID, or why there isn't one. */
export const findAccount = (
  accounts: ReadonlyArray<Summary>,
  account: string,
  userId: UserId,
  people: ReadonlyArray<typeof Person.Type>,
): Summary | AccountNotFound | SeveralAccountsMatch => {
  const idAndName = (one: Summary) => ({
    accountId: one.accountId,
    name: one.name,
    ...ownerOf(one, userId, people),
  });
  const { matches, similar } = matchingName(accounts, ({ accountId }) => accountId, account);
  const [match, ...others] = matches;
  if (match === undefined) {
    return new AccountNotFound({ account, similar: similar.map(idAndName) });
  }
  return others.length > 0
    ? new SeveralAccountsMatch({ account, matches: matches.map(idAndName) })
    : match;
};
