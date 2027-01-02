import * as Schema from "effect/Schema";
import { AccountId } from "../Account/Account.id.ts";
import { Amount } from "../Amount.ts";
import { perCurrency, sumOf, Total, unitFields } from "../perCurrency.ts";
import { purposePeople } from "../Sharing/purposePeople.ts";
import type { Usable } from "../Sharing/reader.ts";
import { invitedField, shownInvited, purposePeopleField } from "../Sharing/shownPeople.ts";
import type { UserId } from "../User.id.ts";
import { BucketSummaryState } from "./BucketSummary.view.ts";

/** A bucket as a user reads it, with the real amounts it holds. */
export const ShownBucket = Schema.Struct({
  bucketId: BucketSummaryState.fields.bucketId,
  ownerId: BucketSummaryState.fields.ownerId,
  name: BucketSummaryState.fields.name,
  closed: BucketSummaryState.fields.closed,
  ...purposePeopleField,
  ...invitedField,
  totals: Schema.Array(Schema.Struct({ ...unitFields, amount: Total })).annotate({
    description:
      "What the bucket holds in each currency. For a shared one, money in accounts that the user isn't on counts here too.",
  }),
  earmarks: Schema.Array(
    Schema.Struct({
      accountId: AccountId,
      accountName: Schema.String,
      ...unitFields,
      amount: Amount,
    }),
  ).annotate({ description: "What the bucket holds in each account that the user is on." }),
});

export const shownBucket = (
  bucket: typeof BucketSummaryState.Type,
  { accounts, elsewhere, people }: Pick<Usable, "accounts" | "elsewhere" | "people">,
  userId: UserId,
): typeof ShownBucket.Type => {
  const { bucketId, ownerId, name, closed } = bucket;
  const inAccounts = (some: Usable["accounts"]) =>
    some.flatMap(({ accountId, name, currency, decimals, earmarks }) =>
      earmarks
        .filter(({ bucketId }) => bucketId === bucket.bucketId)
        .map(({ amount }) => ({ accountId, accountName: name, currency, decimals, amount })),
    );
  const earmarks = inAccounts(accounts);
  return {
    bucketId,
    ownerId,
    name,
    closed,
    ...purposePeople(bucket, [...accounts, ...elsewhere], people),
    ...shownInvited(bucket, userId),
    totals: perCurrency([...earmarks, ...inAccounts(elsewhere)]).map(
      ({ currency, decimals, things }) => ({
        currency,
        decimals,
        amount: sumOf(things.map(({ amount }) => amount)),
      }),
    ),
    earmarks,
  };
};
