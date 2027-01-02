import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { partsOf } from "../Account/parts.ts";
import type { Person } from "../People.ts";
import { perCurrency, sumOf } from "../perCurrency.ts";
import { isSamePurpose, type Purpose, purposeOf } from "../Purpose.ts";
import { type HasMembers, isShared, usersOf } from "./members.ts";
import { personWith, shownUsers } from "./shownPeople.ts";

/** Who shares a bucket or goal, and what each of them set aside for it in all of these accounts. */
export const purposePeople = (
  purpose: Purpose & HasMembers,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
  known: ReadonlyArray<typeof Person.Type>,
) => {
  const parts = accounts.flatMap((account) =>
    account.earmarks
      .filter((earmark) => isSamePurpose(earmark, purposeOf(purpose)))
      .flatMap(({ amount }) =>
        partsOf(account, purposeOf(purpose), amount).map((part) => ({
          ...part,
          currency: account.currency,
          decimals: account.decimals,
        })),
      ),
  );
  const users = usersOf(purpose);
  const gone = new Set(parts.map(({ userId }) => userId).filter((id) => !users.includes(id)));
  if (!isShared(purpose) && gone.size === 0) return {};
  return {
    people: [
      ...shownUsers(purpose, known),
      ...[...gone].map((userId) => ({ ...personWith(userId, known), role: "left" as const })),
    ].map((person) => ({
      ...person,
      setAside: perCurrency(parts.filter(({ userId }) => userId === person.userId)).map(
        ({ currency, decimals, things }) => ({
          currency,
          decimals,
          amount: sumOf(things.map(({ amount }) => amount)),
        }),
      ),
    })),
  };
};
