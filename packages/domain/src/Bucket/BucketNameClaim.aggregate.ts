import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { BucketId } from "./Bucket.id.ts";
import { BucketNameClaimId } from "./BucketNameClaim.id.ts";
import { BucketNameClaimed } from "./CreateBucket.command.ts";

export class BucketNameClaim extends Domain.Aggregate("BucketNameClaim", {
  id: BucketNameClaimId,
  state: Schema.Union([
    Schema.TaggedStruct("Free", {}),
    Schema.TaggedStruct("Claimed", { bucketId: BucketId }),
  ]),
  initial: { _tag: "Free" },
  events: [BucketNameClaimed],
  evolve: {
    BucketNameClaimed: (_, e) => ({ _tag: "Claimed" as const, bucketId: e.bucketId }),
  },
  transitions: {
    AClaimedNameNeverPassesToAnotherBucket: ({ before, after }) =>
      before._tag === "Free" || after._tag === "Free" || after.bucketId === before.bucketId,
  },
}) {}
