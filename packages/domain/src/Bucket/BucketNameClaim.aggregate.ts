import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { BucketId } from "./Bucket.id.ts";
import { BucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameClaimed } from "./BucketNameClaimed.event.ts";
import { BucketNameFreed } from "./BucketNameFreed.event.ts";

export class BucketNameClaim extends Domain.Aggregate("BucketNameClaim", {
  id: BucketNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { bucketId: BucketId }),
  ]),
  initial: { _tag: "Free" },
  events: [BucketNameClaimed, BucketNameFreed],
  evolve: {
    BucketNameClaimed: (_, e) => ({ _tag: "Claimed" as const, bucketId: e.bucketId }),
    BucketNameFreed: () => ({ _tag: "Free" as const }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherBucket: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.bucketId === before.bucketId,
  },
}) {}
