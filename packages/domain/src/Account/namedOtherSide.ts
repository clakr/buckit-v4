import * as Schema from "effect/Schema";
import { unitFields } from "../perCurrency.ts";
import type { AccountSummaryState } from "./AccountSummary.view.ts";
import { OtherSide } from "./otherSide.ts";

/** An entry on another account, with the name and the unit of that account. */
export const NamedOtherSide = Schema.Struct({
  ...OtherSide.fields,
  name: Schema.String,
  currency: Schema.optionalKey(unitFields.currency),
  decimals: Schema.optionalKey(unitFields.decimals),
});

export const namedOtherSide = (
  otherSide: typeof OtherSide.Type,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
): typeof NamedOtherSide.Type => {
  const other = accounts.find(({ accountId }) => accountId === otherSide.accountId);
  // The ID stands in for a name that hasn't reached its view yet.
  if (other === undefined) return { ...otherSide, name: otherSide.accountId };
  const { name, currency, decimals } = other;
  return { ...otherSide, name, currency, decimals };
};
