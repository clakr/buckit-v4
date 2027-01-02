import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UsedIn, withAccount } from "../Account/usedAccounts.ts";
import { notShared, sharingFields } from "../Sharing/members.ts";
import { ownershipEvolve, sharingEvolves } from "../Sharing/sharingEvolves.ts";
import { UserId } from "../User.id.ts";
import { Bucket } from "./Bucket.aggregate.ts";
import { BucketId } from "./Bucket.id.ts";

export const BucketSummaryState = Schema.Struct({
  bucketId: BucketId,
  ownerId: UserId,
  name: Schema.String,
  closed: Schema.Boolean,
  accounts: UsedIn,
  ...sharingFields,
});

export class BucketSummary extends Domain.View("BucketSummary", {
  from: [Bucket],
  key: Bucket,
  state: Schema.NullOr(BucketSummaryState),
  initial: null,
  evolve: {
    BucketCreated: (_, e, { source }) => ({
      bucketId: source.id,
      ownerId: e.ownerId,
      name: e.name,
      closed: false,
      accounts: [],
      ...notShared,
    }),
    BucketRenamed: (bucket, e) => bucket && { ...bucket, name: e.name },
    BucketUsedInAccount: (bucket, e) =>
      bucket && { ...bucket, accounts: withAccount(bucket.accounts, e.accountId) },
    BucketClosed: (bucket) => bucket && { ...bucket, closed: true },
    ...sharingEvolves,
    OwnershipHandedOver: ownershipEvolve,
  },
}) {}
