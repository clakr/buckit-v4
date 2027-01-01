import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UsedIn, withAccount } from "../Account/usedAccounts.ts";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketIsClosed } from "./BucketIsClosed.rejection.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import { BucketUsedInAccount } from "./BucketUsedInAccount.event.ts";
import { BucketClosed } from "./CloseBucket.command.ts";
import { BucketCreated } from "./CreateBucket.command.ts";
import { BucketRenamed } from "./RenameBucket.command.ts";

const BucketState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Open", { ownerId: UserId, name: Schema.String, accounts: UsedIn }),
  Schema.TaggedStruct("Closed", { ownerId: UserId, accounts: UsedIn }),
]);

/** The user's own open bucket, or why they have none here. */
export const ownBucket = (bucket: typeof BucketState.Type, bucketId: BucketId, userId: UserId) => {
  if (bucket._tag === "Uncreated" || bucket.ownerId !== userId) {
    return new BucketNotFound({ bucket: bucketId, similar: [] });
  }
  return bucket._tag === "Closed" ? new BucketIsClosed({ bucketId }) : bucket;
};

/** Only its accounts know what a bucket holds, because each one guards its own earmarks. */
export class Bucket extends Domain.Aggregate("Bucket", {
  id: BucketId,
  state: BucketState,
  initial: { _tag: "Uncreated" },
  events: [BucketCreated, BucketRenamed, BucketUsedInAccount, BucketClosed],
  evolve: {
    BucketCreated: (_, e) => ({
      _tag: "Open" as const,
      ownerId: e.ownerId,
      name: e.name,
      accounts: [],
    }),
    BucketRenamed: (s, e) => (s._tag === "Open" ? { ...s, name: e.name } : s),
    BucketUsedInAccount: (s, e) =>
      s._tag === "Open" ? { ...s, accounts: withAccount(s.accounts, e.accountId) } : s,
    BucketClosed: (s) =>
      s._tag === "Open" ? { _tag: "Closed" as const, ownerId: s.ownerId, accounts: s.accounts } : s,
  },
  transitions: {
    AClosedBucketStaysClosed: ({ before, after }) =>
      before._tag !== "Closed" || after._tag === "Closed",
  },
}) {}
