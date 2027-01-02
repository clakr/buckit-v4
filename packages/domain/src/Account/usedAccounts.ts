import * as Schema from "effect/Schema";
import { isAfter, type Today } from "../CalendarDate.ts";
import { DatePassed } from "../DatePassed.rejection.ts";
import { dateRefusal } from "../Entry.ts";
import { AccountId } from "./Account.id.ts";
import { DateBeforeOpening } from "./DateBeforeOpening.rejection.ts";

/** Every account a bucket or goal was ever used in, so that ending it can reach them all. */
export const UsedIn = Schema.Array(AccountId);

export const isUsedIn = (accounts: typeof UsedIn.Type, accountId: AccountId): boolean =>
  accounts.includes(accountId);

export const withAccount = (accounts: typeof UsedIn.Type, accountId: AccountId) => [
  ...accounts,
  accountId,
];

export const areSameAccounts = (given: ReadonlyArray<AccountId>, used: ReadonlyArray<AccountId>) =>
  given.length === used.length && used.every((accountId) => given.includes(accountId));

/** Why money can't be released on this date, as part of ending its bucket or goal, if it can't. */
const releaseRefusal = (date: string, openings: ReadonlyArray<string>, today: Today) => {
  const refusal = dateRefusal(date, today);
  if (refusal !== undefined) return refusal;
  const { earliest } = today;
  if (isAfter(earliest, date)) return new DatePassed({ date, earliest });
  const opened = openings.find((opening) => isAfter(opening, date));
  return opened === undefined ? undefined : new DateBeforeOpening({ date, opened });
};

/** Whether it can. The proofs take over both of these, which saves them the cases of every date. */
export const canRelease = (...asked: Parameters<typeof releaseRefusal>): boolean =>
  releaseRefusal(...asked) === undefined;

export const whyNotReleased = (...asked: Parameters<typeof releaseRefusal>) => {
  const refusal = releaseRefusal(...asked);
  if (refusal === undefined) throw new Error("This money can be released");
  return refusal;
};
