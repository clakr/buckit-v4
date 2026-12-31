import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { byName } from "../Name.ts";
import { UserId } from "../User.id.ts";
import { Bucket } from "./Bucket.aggregate.ts";
import { BucketId } from "./Bucket.id.ts";

export const OwnedBucket = Schema.Struct({ bucketId: BucketId, ownerId: UserId, name: Schema.String });

export class OwnedBuckets extends Domain.View("OwnedBuckets", {
  from: [Bucket],
  key: UserId,
  keyOf: { BucketCreated: ({ event }) => event.ownerId },
  state: Schema.Record(BucketId, OwnedBucket),
  initial: {},
  evolve: {
    BucketCreated: (buckets, e, { source }) => ({
      ...buckets,
      [source.id]: { bucketId: source.id, ownerId: e.ownerId, name: e.name },
    }),
  },
}) {}

export const sortedBuckets = (
  owned: Option.Option<Readonly<Record<string, typeof OwnedBucket.Type>>>,
) => Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
