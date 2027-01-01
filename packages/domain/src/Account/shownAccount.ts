import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { byName } from "../Name.ts";
import { namedPurpose, NamedPurpose, type OwnPurposes } from "../namedPurpose.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";

const { spent: _, ...accountFields } = AccountSummaryState.fields;

/** An account as a user reads it, with the names of the buckets and goals it holds money for. */
export const ShownAccount = Schema.Struct({
  ...accountFields,
  earmarks: Schema.Array(Schema.Struct({ ...NamedPurpose.fields, amount: Amount })),
});

export const shownAccount = (
  { spent: _, ...account }: typeof AccountSummaryState.Type,
  own: OwnPurposes,
): typeof ShownAccount.Type => ({
  ...account,
  earmarks: account.earmarks
    .map((earmark) => ({ ...namedPurpose(earmark, own), amount: earmark.amount }))
    .sort(byName),
});
