import { type Purpose, isSamePurpose, purposeOf } from "../Purpose.ts";
import type { UserId } from "../User.id.ts";
import type { AccountEntry } from "./EntryStore.ts";

interface Usable {
  readonly accounts: ReadonlyArray<{ readonly accountId: string }>;
  readonly buckets: ReadonlyArray<Purpose>;
  readonly goals: ReadonlyArray<Purpose>;
  readonly debts: ReadonlyArray<{ readonly debtId: string }>;
}

/**
 * Whether an entry involves something that isn't shared with the reader. What someone else wrote
 * about it can then give away what it is.
 */
const isPartlyPrivate = (
  { earmark, otherEarmark, otherSide, debt, distribution }: typeof AccountEntry.Type,
  { accounts, buckets, goals, debts }: Usable,
) => {
  const purposes = [earmark, otherEarmark, ...(distribution?.earmarks ?? [])].flatMap((one) =>
    one === undefined ? [] : [purposeOf(one)],
  );
  const paid = [debt, ...(distribution?.debts ?? [])].flatMap((one) => one ?? []);
  return (
    purposes.some(
      (purpose) => ![...buckets, ...goals].some((one) => isSamePurpose(one, purpose)),
    ) ||
    paid.some(({ debtId }) => !debts.some((one) => one.debtId === debtId)) ||
    (otherSide !== undefined &&
      !accounts.some(({ accountId }) => accountId === otherSide.accountId))
  );
};

/** An entry of an account as a user may read it, without a note that isn't meant for them. */
export const withReadableNote = (
  entry: typeof AccountEntry.Type,
  usable: Usable,
  reader: UserId,
): typeof AccountEntry.Type => {
  if (entry.note === undefined || entry.userId === reader || !isPartlyPrivate(entry, usable)) {
    return entry;
  }
  const { note: _, ...readable } = entry;
  return readable;
};
