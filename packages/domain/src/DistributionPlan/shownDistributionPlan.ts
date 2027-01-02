import * as Schema from "effect/Schema";
import { NamedContact } from "../Contact/NamedContact.ts";
import { DebtId } from "../Debt/Debt.id.ts";
import type { OwnedDebt } from "../Debt/OwnedDebts.view.ts";
import { contactNamed } from "../Debt/shownDebt.ts";
import { DebtLine, EarmarkLine, type Lines } from "../Distribution/lines.ts";
import { namedPurpose, type OwnPurposes } from "../namedPurpose.ts";
import { OwnedDistributionPlan } from "./OwnedDistributionPlans.view.ts";

/** What lines can name, to show their names. */
export interface LineNames extends OwnPurposes {
  readonly contacts: ReadonlyArray<typeof NamedContact.Type>;
  readonly debts: ReadonlyArray<typeof OwnedDebt.Type>;
}

/** The contact that a debt is with, once the debt reached its view. */
export const contactOfDebt = (debtId: DebtId, { debts, contacts }: LineNames) => {
  const debt = debts.find((one) => one.debtId === debtId);
  return debt === undefined ? {} : { contact: contactNamed(contacts, debt.contactId) };
};

/** Lines with the names that their buckets, goals and contacts have now. */
export const NamedLines = Schema.Struct({
  earmarks: Schema.Array(Schema.Struct({ ...EarmarkLine.fields, name: Schema.String })),
  debts: Schema.Array(
    Schema.Struct({
      ...DebtLine.fields,
      contact: Schema.optionalKey(NamedContact),
    }),
  ),
});

export const namedLines = <
  Earmark extends Lines["earmarks"][number],
  Payment extends Lines["debts"][number],
>(
  {
    earmarks,
    debts,
  }: { readonly earmarks: ReadonlyArray<Earmark>; readonly debts: ReadonlyArray<Payment> },
  names: LineNames,
) => ({
  earmarks: earmarks.map((line) => ({ ...line, ...namedPurpose(line, names) })),
  debts: debts.map((line) => ({ ...line, ...contactOfDebt(line.debtId, names) })),
});

/** A plan as a user reads it. */
export const ShownDistributionPlan = Schema.Struct({
  ...OwnedDistributionPlan.fields,
  ...NamedLines.fields,
});

export const shownDistributionPlan = (
  plan: typeof OwnedDistributionPlan.Type,
  names: LineNames,
): typeof ShownDistributionPlan.Type => ({ ...plan, ...namedLines(plan, names) });
