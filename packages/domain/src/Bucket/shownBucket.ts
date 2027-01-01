import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { Amount } from "../Amount.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { OwnedBucket } from "./OwnedBuckets.view.ts";

/** A bucket as a user reads it, with the real amounts it holds. */
export const ShownBucket = Schema.Struct({
  ...OwnedBucket.fields,
  totals: Schema.Array(Schema.Struct({ ...unitFields, amount: Total })).annotate({
    description: "What the bucket holds in each currency.",
  }),
  earmarks: Schema.Array(
    Schema.Struct({
      accountId: AccountId,
      accountName: Schema.String,
      ...unitFields,
      amount: Amount,
    }),
  ).annotate({ description: "What the bucket holds in each account." }),
});

export const shownBucket = (
  bucket: typeof OwnedBucket.Type,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
): typeof ShownBucket.Type => {
  const earmarks = accounts.flatMap(({ accountId, name, currency, decimals, earmarks }) =>
    earmarks
      .filter(({ bucketId }) => bucketId === bucket.bucketId)
      .map(({ amount }) => ({ accountId, accountName: name, currency, decimals, amount })),
  );
  return {
    ...bucket,
    totals: perCurrency(earmarks).map(({ currency, decimals, things }) => ({
      currency,
      decimals,
      amount: sumOf(things.map(({ amount }) => amount)),
    })),
    earmarks,
  };
};
