import * as Domain from "@alchemy.run/domain";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { byName } from "../Name.ts";
import { UserId } from "../User.id.ts";
import { Bucket } from "./Bucket.aggregate.ts";
import { BucketId } from "./Bucket.id.ts";

export const OwnedBucket = Schema.Struct({
  bucketId: BucketId,
  ownerId: UserId,
  name: Schema.String,
  closed: Schema.Boolean,
});

type Owned = Readonly<Record<BucketId, typeof OwnedBucket.Type>>;

const withChange = (
  buckets: Owned,
  bucketId: BucketId,
  change: Partial<Pick<typeof OwnedBucket.Type, "name" | "closed">>,
): Owned => {
  const bucket = buckets[bucketId];
  return bucket === undefined ? buckets : { ...buckets, [bucketId]: { ...bucket, ...change } };
};

export class OwnedBuckets extends Domain.View("OwnedBuckets", {
  from: [Bucket],
  key: UserId,
  keyOf: {
    BucketCreated: ({ event }) => event.ownerId,
    BucketRenamed: ({ event }) => event.ownerId,
    BucketClosed: ({ event }) => event.ownerId,
  },
  state: Schema.Record(BucketId, OwnedBucket),
  initial: {},
  evolve: {
    BucketCreated: (buckets, e, { source }) => ({
      ...buckets,
      [source.id]: { bucketId: source.id, ownerId: e.ownerId, name: e.name, closed: false },
    }),
    BucketRenamed: (buckets, e, { source }) => withChange(buckets, source.id, { name: e.name }),
    BucketClosed: (buckets, _, { source }) => withChange(buckets, source.id, { closed: true }),
  },
}) {}

export const sortedBuckets = (
  owned: Option.Option<Readonly<Record<string, typeof OwnedBucket.Type>>>,
) => Object.values(Option.getOrElse(owned, () => ({}))).sort(byName);
