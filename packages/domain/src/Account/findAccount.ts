import { nameKey } from "../Name.ts";
import { AccountNotFound } from "./AccountNotFound.rejection.ts";
import type { AccountSummaryState } from "./AccountSummary.view.ts";
import { SeveralAccountsMatch } from "./SeveralAccountsMatch.rejection.ts";

type Summary = typeof AccountSummaryState.Type;

const idAndName = ({ accountId, name }: Summary) => ({ accountId, name });

/** The one account with this whole name or ID, or why there isn't one. */
export const findAccount = (
  accounts: ReadonlyArray<Summary>,
  account: string,
): Summary | AccountNotFound | SeveralAccountsMatch => {
  const wanted = nameKey(account);
  const [match, ...others] = accounts.filter(
    ({ accountId, name }) => accountId === wanted || nameKey(name) === wanted,
  );
  if (match === undefined) {
    const similar = accounts.filter(({ name }) => nameKey(name).includes(wanted)).map(idAndName);
    return new AccountNotFound({ account, similar });
  }
  if (others.length > 0) {
    return new SeveralAccountsMatch({ account, matches: [match, ...others].map(idAndName) });
  }
  return match;
};
