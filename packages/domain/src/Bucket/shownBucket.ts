import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import type { AccountSummaryState } from "../Account/AccountSummary.view.ts";
import { Amount } from "../Amount.ts";
import { Currency } from "../Currency.ts";
import { OwnedBucket } from "./OwnedBuckets.view.ts";

const money = { currency: Currency, decimals: Schema.Int };

/** A bucket as a user reads it, with the real amounts it holds. */
export const ShownBucket = Schema.Struct({
  ...OwnedBucket.fields,
  totals: Schema.Array(
    Schema.Struct({
      ...money,
      // Several accounts together can hold more than is exact, and must stay readable.
      amount: Schema.Finite,
    }),
  ).annotate({ description: "What the bucket holds in each currency." }),
  earmarks: Schema.Array(
    Schema.Struct({ accountId: AccountId, accountName: Schema.String, ...money, amount: Amount }),
  ).annotate({ description: "What the bucket holds in each account." }),
});

type Shown = typeof ShownBucket.Type;

export const shownBucket = (
  bucket: typeof OwnedBucket.Type,
  accounts: ReadonlyArray<typeof AccountSummaryState.Type>,
): Shown => {
  const earmarks = accounts.flatMap(({ accountId, name, currency, decimals, earmarks }) =>
    earmarks
      .filter(({ bucketId }) => bucketId === bucket.bucketId)
      .map(({ amount }) => ({ accountId, accountName: name, currency, decimals, amount })),
  );
  const totals = new Map<string, Shown["totals"][number]>();
  for (const { currency, decimals, amount } of earmarks) {
    // An account keeps the decimals its currency had when it opened, and only like amounts add up.
    const unit = `${currency}:${decimals}`;
    const sofar = totals.get(unit)?.amount ?? 0;
    totals.set(unit, { currency, decimals, amount: sofar + amount });
  }
  return {
    ...bucket,
    totals: [...totals.values()].sort((a, b) => a.currency.localeCompare(b.currency, "en")),
    earmarks,
  };
};
