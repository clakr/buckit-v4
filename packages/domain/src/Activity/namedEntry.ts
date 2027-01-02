import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import type { DebtSide } from "../Account/debtSide.ts";
import { changedParts, type EarmarkChange } from "../Account/earmarks.ts";
import type { AccountEntry } from "../Account/EntryStore.ts";
import { namedOtherSide } from "../Account/namedOtherSide.ts";
import { withReadableNote } from "../Account/privateNote.ts";
import type { OwnedDebt } from "../Debt/OwnedDebts.view.ts";
import { contactNamed } from "../Debt/shownDebt.ts";
import type { OwnedDistributionPlan } from "../DistributionPlan/OwnedDistributionPlans.view.ts";
import { type LineNames, namedLines } from "../DistributionPlan/shownDistributionPlan.ts";
import { namedPurpose } from "../namedPurpose.ts";
import type { Person } from "../People.ts";
import { personWith } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
import type { ActivityLogEntry } from "./ActivityLogEntry.ts";

type AnAccount = typeof AccountSummaryState.Type;
type Plans = ReadonlyArray<typeof OwnedDistributionPlan.Type>;

/** What a reader can see the names of. */
export interface KnownNames extends LineNames {
  readonly accounts: ReadonlyArray<AnAccount>;
  readonly plans: Plans;
  readonly reader: UserId;
  /** Who the others are that made these entries. */
  readonly people: ReadonlyArray<typeof Person.Type>;
  /** Whether the reader ever shared something with the user who recorded this. */
  readonly isKnownMaker: (made: { readonly stream: string; readonly userId: UserId }) => boolean;
}

/** Who made an entry, unless it was the reader or someone they never shared anything with. */
export const madeBy = (
  made: { readonly stream: string; readonly userId: UserId },
  { reader, people, isKnownMaker }: KnownNames,
) =>
  made.userId !== reader && isKnownMaker(made) ? { madeBy: personWith(made.userId, people) } : {};

export const accountNamed = ({ accountId, name, currency, decimals }: AnAccount) => ({
  account: { accountId, name, currency, decimals },
});

export const planNamed = (plans: Plans, planId: string | undefined) => {
  const own = plans.find((one) => one.planId === planId);
  if (own === undefined) return {};
  const { name, currency, decimals } = own;
  return { plan: { planId: own.planId, name, currency, decimals } };
};

export const debtAndContact = (
  contacts: LineNames["contacts"],
  debt: typeof OwnedDebt.Type | undefined,
  entry?: typeof DebtSide.Type,
) => {
  if (debt === undefined) return {};
  const { debtId, contactId, direction, currency, decimals } = debt;
  return {
    contact: contactNamed(contacts, contactId),
    debt: {
      debtId,
      direction,
      currency,
      decimals,
      ...(entry === undefined ? {} : { entryId: entry.entryId, amount: entry.amount }),
    },
  };
};

/** An entry of an account as its reader sees it, with the names that things have now. */
export const namedEntry = (
  stored: typeof AccountEntry.Type,
  account: AnAccount,
  stream: string,
  known: KnownNames,
): typeof ActivityLogEntry.Type => {
  const { accounts, contacts, debts, plans, reader } = known;
  const { accountId, earmark, otherEarmark, otherSide, debt, distribution, ...entry } =
    withReadableNote(stored, known, reader);
  const changed = (one: typeof EarmarkChange.Type) => ({
    ...namedPurpose(one, known),
    change: one.change,
    ...changedParts(one),
  });
  const paidOn = debts.find((one) => one.debtId === debt?.debtId);
  return {
    ...entry,
    ...madeBy({ stream, userId: entry.userId }, known),
    ...accountNamed(account),
    ...(earmark === undefined ? {} : { earmark: changed(earmark) }),
    ...(otherEarmark === undefined ? {} : { otherEarmark: changed(otherEarmark) }),
    ...(otherSide === undefined ? {} : { otherSide: namedOtherSide(otherSide, accounts) }),
    ...(debt !== undefined && paidOn === undefined ? { privateDebt: true as const } : {}),
    ...debtAndContact(contacts, paidOn, debt),
    ...(distribution === undefined
      ? {}
      : {
          ...planNamed(plans, distribution.planId),
          distribution: namedLines(distribution, known),
        }),
  };
};
