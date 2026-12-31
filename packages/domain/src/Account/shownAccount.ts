import * as Schema from "effect/Schema";
import { Amount } from "../Amount.ts";
import { NamedBucket } from "../Bucket/NamedBucket.ts";
import { byName } from "../Name.ts";
import { AccountSummaryState } from "./AccountSummary.view.ts";

/** An account as a user reads it, with the names of the buckets it holds money for. */
export const ShownAccount = Schema.Struct({
  ...AccountSummaryState.fields,
  earmarks: Schema.Array(Schema.Struct({ ...NamedBucket.fields, amount: Amount })),
});

export const shownAccount = (
  account: typeof AccountSummaryState.Type,
  buckets: ReadonlyArray<typeof NamedBucket.Type>,
): typeof ShownAccount.Type => ({
  ...account,
  earmarks: account.earmarks
    .map((earmark) => ({
      ...earmark,
      // The ID stands in for a name that hasn't reached its view yet.
      name:
        buckets.find(({ bucketId }) => bucketId === earmark.bucketId)?.name ?? earmark.bucketId,
    }))
    .sort(byName),
});
