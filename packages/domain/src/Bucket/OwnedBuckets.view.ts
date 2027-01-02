import * as Domain from "@alchemy.run/domain";
import * as Schema from "effect/Schema";
import { UserId } from "../User.id.ts";
import { BucketId } from "./Bucket.id.ts";
import { BucketSummary, BucketSummaryState } from "./BucketSummary.view.ts";

export class OwnedBuckets extends Domain.View("OwnedBuckets", {
  from: [BucketSummary],
  key: UserId,
  keyOf: { BucketSummary: ({ state }) => state?.ownerId },
  state: Schema.Record(BucketId, BucketSummaryState),
  initial: {},
  evolve: {
    BucketSummary: (buckets, _, { source, state }) =>
      state ? { ...buckets, [source.id]: state } : buckets,
  },
  version: 1,
}) {}
