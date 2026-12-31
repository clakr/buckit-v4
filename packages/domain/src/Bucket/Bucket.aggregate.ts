import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketNotFound } from "./BucketNotFound.rejection.ts";
import { BucketCreated } from "./CreateBucket.command.ts";

const BucketState = Schema.Union([
  Schema.TaggedStruct("Uncreated", {}),
  Schema.TaggedStruct("Open", { ownerId: UserId }),
]);

/** The user's own open bucket, or why they have none here. */
export const ownBucket = (bucket: typeof BucketState.Type, bucketId: BucketId, userId: UserId) =>
  bucket._tag === "Open" && bucket.ownerId === userId
    ? bucket
    : new BucketNotFound({ bucket: bucketId, similar: [] });

/** Only its accounts know what a bucket holds, because each one guards its own earmarks. */
export class Bucket extends Domain.Aggregate("Bucket", {
  id: BucketId,
  state: BucketState,
  initial: { _tag: "Uncreated" },
  events: [BucketCreated],
  evolve: {
    BucketCreated: (_, e) => ({ _tag: "Open" as const, ownerId: e.ownerId }),
  },
}) {}
