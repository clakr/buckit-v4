import * as Schema from "effect/Schema";
import { privateField } from "../namedPurpose.ts";
import { unitFields } from "../perCurrency.ts";
import type { AccountSummaryState } from "./AccountSummary.view.ts";
import { OtherSide } from "./otherSide.ts";

/** An entry on another account, with the name and the unit of that account. */
export const NamedOtherSide = Schema.Struct({
  ...OtherSide.fields,
  name: Schema.optionalKey(Schema.String),
  private: privateField,
  currency: Schema.optionalKey(unitFields.currency),
  decimals: Schema.optionalKey(unitFields.decimals),
});

export const namedOtherSide = (
  otherSide: typeof OtherSide.Type,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
): typeof NamedOtherSide.Type => {
  const other = accounts.find(({ accountId }) => accountId === otherSide.accountId);
  if (other === undefined) return { ...otherSide, private: true };
  const { name, currency, decimals } = other;
  return { ...otherSide, name, currency, decimals };
};
